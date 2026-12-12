defmodule WandererAppWeb.Hpwhs.ScanInfoTest do
  use WandererApp.DataCase, async: false

  alias WandererAppWeb.Hpwhs.ScanInfo

  setup do
    user = create_user()
    character = create_character(%{user_id: user.id})
    map = create_map(%{owner_id: character.id})
    %{map: map, character: character}
  end

  defp sig(system, group, extra \\ %{}),
    do:
      create_map_system_signature(
        system.id,
        Map.merge(%{group: group, kind: "Cosmic Signature"}, extra)
      )

  test "counts signatures and identified ones per system", %{map: map} do
    scanned = create_map_system(map.id, %{solar_system_id: 31_000_001})
    sig(scanned, "Wormhole")
    sig(scanned, "Gas Site")
    sig(scanned, "Cosmic Signature")
    sig(scanned, nil)

    info = ScanInfo.for_map(map.id)

    assert %{"31000001" => %{total: 4, identified: 2, scanned_at: scanned_at}} = info
    assert {:ok, at, 0} = DateTime.from_iso8601(scanned_at)
    assert DateTime.diff(DateTime.utc_now(), at, :second) in 0..120
  end

  test "leaves out deleted signatures, empty and hidden systems, and other maps", %{
    map: map,
    character: character
  } do
    system = create_map_system(map.id, %{solar_system_id: 31_000_002})
    sig(system, "Wormhole")
    sig(system, "Wormhole", %{deleted: true})

    _empty = create_map_system(map.id, %{solar_system_id: 31_000_003})

    hidden = create_map_system(map.id, %{solar_system_id: 31_000_004, visible: false})
    sig(hidden, "Wormhole")

    other_map = create_map(%{owner_id: character.id})
    other = create_map_system(other_map.id, %{solar_system_id: 31_000_005})
    sig(other, "Wormhole")

    info = ScanInfo.for_map(map.id)

    assert Map.keys(info) == ["31000002"]
    assert %{total: 1, identified: 1} = info["31000002"]
  end

  test "event reply is empty until the map has loaded" do
    socket = %Phoenix.LiveView.Socket{assigns: %{__changed__: %{}, map_loaded?: false}}
    assert {:reply, %{loaded: false, systems: %{}}, ^socket} = ScanInfo.handle_event(%{}, socket)
  end
end
