defmodule WandererAppWeb.Hpwhs.EolTimes do
  @moduledoc """
  hpwhs fork addition (not in upstream Wanderer).

  Handles the `hpwhs_eol_times` UI event: replies with when each EOL connection on
  the map went end-of-life (see `WandererApp.Hpwhs.EolSince`), or `loaded: false`
  while the map is still loading so the browser asks again.
  """

  def handle_event(_body, %{assigns: %{map_id: map_id, map_loaded?: true}} = socket)
      when is_binary(map_id) do
    {:reply, %{loaded: true, connections: WandererApp.Hpwhs.EolSince.for_map(map_id)}, socket}
  end

  def handle_event(_body, socket), do: {:reply, %{loaded: false, connections: %{}}, socket}
end
