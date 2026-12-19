defmodule WandererApp.Hpwhs.EveScoutConnections do
  @moduledoc """
  hpwhs fork addition (not in upstream Wanderer).

  Thera and Turnur connections from EVE-Scout's public API, for the Thera and Turnur map
  widgets. Upstream's TheraDataFetcher and TurnurDataFetcher keep only what route finding
  needs, so this asks EVE-Scout itself, on demand, and keeps each hub's answer for one
  minute so many open maps make at most one request a minute per hub.

  Each connection is a plain map:

    * `id`, `system_id`, `system_name`, `region_name`, `security` (the system outside the hub)
    * `hub_signature` (the signature in Thera or Turnur), `system_signature` (in the system)
    * `wh_type`, `wh_exits_outward` (true when the typed hole is in the hub)
    * `ship_size` (the map's ship size number: 0 small to 4 capital)
    * `expires_at` (ISO 8601)
  """

  require Logger

  @base_url "https://api.eve-scout.com/v2/public"
  @ttl :timer.minutes(1)
  @hubs ~w(thera turnur)

  def hubs, do: @hubs

  @doc "Returns `{:ok, connections}` for \"thera\" or \"turnur\", or `{:error, reason}`."
  def get(hub) when hub in @hubs do
    key = "hpwhs_eve_scout_" <> hub

    case WandererApp.Cache.get(key) do
      nil ->
        with {:ok, body} <- fetch(hub) do
          connections = body |> Enum.map(&to_connection/1) |> Enum.reject(&is_nil/1)
          WandererApp.Cache.put(key, connections, ttl: @ttl)
          {:ok, connections}
        end

      connections ->
        {:ok, connections}
    end
  end

  def get(_hub), do: {:error, :unknown_hub}

  defp fetch(hub) do
    case Req.get("#{@base_url}/signatures",
           params: [system_name: hub],
           retry: false,
           connect_options: [timeout: 10_000],
           receive_timeout: 10_000
         ) do
      {:ok, %{status: 200, body: body}} when is_list(body) ->
        {:ok, body}

      {:ok, %{status: status}} ->
        Logger.warning("hpwhs eve-scout #{hub}: HTTP #{status}")
        {:error, :bad_response}

      {:error, reason} ->
        Logger.warning("hpwhs eve-scout #{hub}: #{inspect(reason)}")
        {:error, :unreachable}
    end
  end

  @doc false
  def to_connection(%{"signature_type" => "wormhole", "in_system_id" => system_id} = sig)
      when is_integer(system_id) do
    %{
      id: sig["id"],
      system_id: system_id,
      system_name: sig["in_system_name"],
      region_name: sig["in_region_name"],
      security: security(system_id),
      hub_signature: sig["out_signature"],
      system_signature: sig["in_signature"],
      wh_type: sig["wh_type"],
      wh_exits_outward: sig["wh_exits_outward"] == true,
      ship_size: ship_size(sig["max_ship_size"]),
      expires_at: sig["expires_at"]
    }
  end

  def to_connection(_sig), do: nil

  # EVE-Scout's sizes, as the map's ship size numbers (ShipSizeStatus in the frontend).
  @doc false
  def ship_size("small"), do: 0
  def ship_size("medium"), do: 1
  def ship_size("large"), do: 2
  def ship_size("xlarge"), do: 3
  def ship_size("capital"), do: 4
  def ship_size(_), do: nil

  defp security(system_id) do
    case WandererApp.CachedInfo.get_system_static_info(system_id) do
      {:ok, %{security: security}} -> security
      _ -> nil
    end
  end
end
