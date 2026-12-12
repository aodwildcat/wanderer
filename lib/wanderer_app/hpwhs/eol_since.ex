defmodule WandererApp.Hpwhs.EolSince do
  @moduledoc """
  hpwhs fork addition (not in upstream Wanderer).

  Remembers when a wormhole connection went end-of-life, for the EOL timer drawn
  next to the connection on the map. "End of life" here is either of the two
  shortest lifetimes, 1H and 4H; the timer counts from the first time the hole
  was set to either and stops when it is set back to a longer one.

  Upstream only keeps a time for 1H, in its cache. This one is kept in the
  connection's `custom_info` column (an existing JSON text column upstream does
  not otherwise use for connections), so it survives restarts and deploys with
  no schema change. For a connection with no time of our own, e.g. one marked
  before this fork shipped, upstream's times are used: its 1H mark time, else
  the time the connection's lifetime last changed (which upstream keeps for its
  automatic ageing, and which for a 4H hole is when it was set to 4H).
  """

  import Ecto.Query
  require Logger

  # TimeStatus 1 = 1H, 2 = 4H (see map_server_connections_impl.ex)
  @eol_statuses [1, 2]
  @upstream_eol_1h 1
  @key "hpwhs_eol_since"

  def eol_status?(time_status), do: time_status in @eol_statuses

  @doc """
  Called after a connection's time status changed: stamps the moment it went EOL,
  or clears the stamp when it was set back to a longer lifetime. Never raises.
  """
  def track(%{id: connection_id, time_status: new_status}, old_status) do
    cond do
      eol_status?(new_status) and not eol_status?(old_status) ->
        put(
          connection_id,
          DateTime.utc_now() |> DateTime.truncate(:second) |> DateTime.to_iso8601()
        )

      eol_status?(old_status) and not eol_status?(new_status) ->
        put(connection_id, nil)

      true ->
        :ok
    end
  rescue
    error ->
      Logger.warning("[hpwhs] EOL time not recorded: #{inspect(error)}")
      :ok
  end

  def track(_connection, _old_status), do: :ok

  @doc """
  EOL start time (ISO-8601 UTC) of every EOL connection on a map that has one,
  keyed like the browser's connection ids: "<source>_<target>".
  """
  def for_map(map_id) do
    from(c in "map_chain_v1",
      where: c.map_id == type(^map_id, Ecto.UUID) and c.time_status in ^@eol_statuses,
      select: {c.id, c.solar_system_source, c.solar_system_target, c.time_status, c.custom_info}
    )
    |> WandererApp.Repo.all()
    |> Enum.reduce(%{}, fn {id, source, target, time_status, custom_info}, acc ->
      case since(map_id, Ecto.UUID.cast!(id), time_status, custom_info) do
        nil -> acc
        iso -> Map.put(acc, "#{source}_#{target}", iso)
      end
    end)
  end

  defp since(map_id, connection_id, time_status, custom_info) do
    case decode(custom_info) do
      {:ok, %{@key => iso}} when is_binary(iso) -> iso
      _ -> upstream_time(map_id, connection_id, time_status)
    end
  end

  defp upstream_time(map_id, connection_id, time_status) do
    mark_eol =
      if time_status == @upstream_eol_1h,
        do: WandererApp.Cache.get("map_#{map_id}:conn_#{connection_id}:mark_eol_time")

    # Read the cache directly: upstream's get_start_time would invent "now" if missing.
    case mark_eol || WandererApp.Cache.get("map_#{map_id}:conn_#{connection_id}:start_time") do
      %DateTime{} = time -> time |> DateTime.truncate(:second) |> DateTime.to_iso8601()
      _ -> nil
    end
  end

  defp put(connection_id, value) do
    {:ok, uuid} = Ecto.UUID.dump(connection_id)
    row = from(c in "map_chain_v1", where: c.id == ^uuid)

    current = row |> select([c], c.custom_info) |> WandererApp.Repo.one()

    # Leave anything that isn't our JSON alone.
    with {:ok, info} <- decode(current) do
      info = if value, do: Map.put(info, @key, value), else: Map.delete(info, @key)
      encoded = if info == %{}, do: nil, else: Jason.encode!(info)
      row |> WandererApp.Repo.update_all(set: [custom_info: encoded])
      :ok
    else
      _ -> :ok
    end
  end

  defp decode(nil), do: {:ok, %{}}
  defp decode(""), do: {:ok, %{}}

  defp decode(text) when is_binary(text) do
    case Jason.decode(text) do
      {:ok, map} when is_map(map) -> {:ok, map}
      _ -> :error
    end
  end

  defp decode(_), do: :error
end
