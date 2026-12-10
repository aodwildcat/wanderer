defmodule WandererAppWeb.Hpwhs.UntrackedEditing do
  @moduledoc """
  hpwhs fork addition (not in upstream Wanderer).

  Upstream only lets a user edit a map (add, move, rename or delete systems,
  connections, signatures, comments, pings, ...) while at least one of their
  characters is tracked on that map; otherwise those events are silently
  ignored. This fork lets users edit without tracking.

  How: every map UI event passes through `handle_ui_event/3` (called from
  `WandererAppWeb.MapLive.handle_event/3`). For the editing events listed
  below, when the user tracks nobody on the map, the upstream handler is run
  as if `has_tracked_characters?` were true, and the real value (false) is put
  back afterwards. Upstream handlers are not modified.

  Everything else still applies: the map's permissions (add_system,
  delete_system, ...) decide what a user may do, and changes are recorded
  against the user's main character for the map, which upstream picks from the
  user's characters with access to the map, tracked or not. Tracking events
  themselves (track/untrack/follow) are not in the list and pass through
  untouched.
  """

  alias WandererAppWeb.MapEventHandler

  @editing_events [
    # systems
    "manual_add_system",
    "manual_paste_systems_and_connections",
    "update_system_position",
    "update_system_positions",
    "delete_systems",
    # connections
    "manual_add_connection",
    "manual_delete_connection",
    "update_passage_mass",
    # signatures and structures
    "link_signature_to_system",
    "unlink_signature",
    "update_structures",
    # comments
    "addSystemComment",
    "getSystemComments",
    "deleteSystemComment",
    # routes and in-game waypoint
    "add_hub",
    "delete_hub",
    "set_autopilot_waypoint",
    # pings
    "add_ping",
    "cancel_ping",
    # map import
    "import_map_data"
  ]

  # update_system_name, update_system_labels, update_connection_type, ...
  @editing_prefixes ["update_system_", "update_connection_"]

  @doc "True for map events that upstream allows only with a tracked character."
  def editing_event?(event) when is_binary(event),
    do: event in @editing_events or String.starts_with?(event, @editing_prefixes)

  def editing_event?(_event), do: false

  def handle_ui_event(
        event,
        body,
        %{assigns: %{has_tracked_characters?: false, main_character_id: main_character_id}} =
          socket
      )
      when not is_nil(main_character_id) do
    if editing_event?(event) do
      socket
      |> Phoenix.Component.assign(:has_tracked_characters?, true)
      |> then(&MapEventHandler.handle_ui_event(event, body, &1))
      |> restore_untracked()
    else
      MapEventHandler.handle_ui_event(event, body, socket)
    end
  end

  def handle_ui_event(event, body, socket),
    do: MapEventHandler.handle_ui_event(event, body, socket)

  defp restore_untracked({:noreply, socket}), do: {:noreply, untracked(socket)}
  defp restore_untracked({:reply, reply, socket}), do: {:reply, reply, untracked(socket)}
  defp restore_untracked(other), do: other

  defp untracked(socket), do: Phoenix.Component.assign(socket, :has_tracked_characters?, false)
end
