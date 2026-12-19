defmodule WandererAppWeb.Hpwhs.EveScout do
  @moduledoc """
  hpwhs fork addition (not in upstream Wanderer).

  Backs the Thera and Turnur map widgets: `hpwhs_eve_scout` with `%{"hub" => "thera"}` or
  `"turnur"` replies with that hub's connections from EVE-Scout
  (see `WandererApp.Hpwhs.EveScoutConnections`). Anyone viewing the map may ask; the data
  is public.
  """

  def handle_event(%{"hub" => hub}, socket) when is_binary(hub) do
    case WandererApp.Hpwhs.EveScoutConnections.get(String.downcase(hub)) do
      {:ok, connections} -> {:reply, %{ok: true, connections: connections}, socket}
      {:error, reason} -> {:reply, %{ok: false, reason: to_string(reason)}, socket}
    end
  end

  def handle_event(_body, socket), do: {:reply, %{ok: false, reason: "bad_request"}, socket}
end
