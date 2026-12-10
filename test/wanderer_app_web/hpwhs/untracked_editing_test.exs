defmodule WandererAppWeb.Hpwhs.UntrackedEditingTest do
  # hpwhs fork test (not in upstream Wanderer).
  use ExUnit.Case, async: true

  alias WandererAppWeb.Hpwhs.UntrackedEditing

  describe "editing_event?/1" do
    test "covers the map editing events upstream gates on a tracked character" do
      for event <- [
            "manual_add_system",
            "manual_paste_systems_and_connections",
            "update_system_position",
            "update_system_positions",
            "update_system_name",
            "update_system_labels",
            "delete_systems",
            "manual_add_connection",
            "manual_delete_connection",
            "update_connection_type",
            "update_connection_mass_status",
            "update_passage_mass",
            "link_signature_to_system",
            "unlink_signature",
            "update_structures",
            "addSystemComment",
            "getSystemComments",
            "deleteSystemComment",
            "add_hub",
            "delete_hub",
            "set_autopilot_waypoint",
            "add_ping",
            "cancel_ping",
            "import_map_data"
          ] do
        assert UntrackedEditing.editing_event?(event), "expected #{event} to be an editing event"
      end
    end

    test "leaves tracking and read-only events alone" do
      for event <- [
            "startTracking",
            "updateCharacterTracking",
            "updateFollowingCharacter",
            "updateMainCharacter",
            "search_systems",
            "get_passages",
            "load_signatures"
          ] do
        refute UntrackedEditing.editing_event?(event),
               "expected #{event} not to be an editing event"
      end

      refute UntrackedEditing.editing_event?(nil)
    end
  end
end
