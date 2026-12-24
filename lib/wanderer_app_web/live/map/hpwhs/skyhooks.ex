defmodule WandererAppWeb.Hpwhs.Skyhooks do
  @moduledoc """
  hpwhs fork addition (not in upstream Wanderer).

  Backs the Skyhooks map widget: `hpwhs_skyhooks` with `%{"system_id" => id, "radius" => n}`
  replies with the raidable skyhooks within `n` jumps of that system, from the bridge
  (see `WandererApp.Hpwhs.Skyhooks`). Anyone viewing the map may ask.

  `%{"status" => true}` replies `%{configured: bool}`: whether this server has a bridge
  set up. Without one the widget is hidden (servers running the fork without a bridge).
  """

  alias WandererApp.Hpwhs.Skyhooks

  def handle_event(%{"status" => true}, socket),
    do: {:reply, %{ok: true, configured: Skyhooks.configured?()}, socket}

  def handle_event(%{"system_id" => system_id} = body, socket) do
    with {:ok, id} <- parse_int(system_id),
         {:ok, radius} <- parse_int(Map.get(body, "radius", 5)) do
      case Skyhooks.nearby(id, radius) do
        {:ok, result} ->
          {:reply, Map.put(result, :ok, true), socket}

        {:error, reason} ->
          {:reply, %{ok: false, reason: to_string(reason), origin_nullsec: Skyhooks.nullsec?(id)},
           socket}
      end
    else
      _ -> {:reply, %{ok: false, reason: "bad_request"}, socket}
    end
  end

  def handle_event(_body, socket), do: {:reply, %{ok: false, reason: "bad_request"}, socket}

  defp parse_int(v) when is_integer(v), do: {:ok, v}

  defp parse_int(v) when is_binary(v) do
    case Integer.parse(v) do
      {i, ""} -> {:ok, i}
      _ -> :error
    end
  end

  defp parse_int(_), do: :error
end
