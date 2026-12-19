defmodule WandererAppWeb.Hpwhs.MapSignaturesTest do
  use WandererApp.DataCase, async: false

  alias WandererAppWeb.Hpwhs.MapSignatures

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

  test "lists every signature with the system it is in", %{map: map} do
    a = create_map_system(map.id, %{solar_system_id: 31_000_001})
    b = create_map_system(map.id, %{solar_system_id: 31_000_002})
    sig(a, "Gas Site", %{eve_id: "GAS-001", name: "Vital Core Reservoir"})
    sig(b, "Wormhole", %{eve_id: "WHH-002", type: "H296"})

    sigs = MapSignatures.for_map(map.id)

    assert [
             %{
               eve_id: "GAS-001",
               group: "Gas Site",
               name: "Vital Core Reservoir",
               solar_system_id: 31_000_001
             },
             %{eve_id: "WHH-002", group: "Wormhole", type: "H296", solar_system_id: 31_000_002}
           ] = sigs

    assert {:ok, _, 0} = DateTime.from_iso8601(hd(sigs).updated_at)
  end

  test "leaves out deleted signatures, hidden systems and other maps", %{
    map: map,
    character: character
  } do
    system = create_map_system(map.id, %{solar_system_id: 31_000_003})
    sig(system, "Gas Site", %{eve_id: "KEEP-01"})
    sig(system, "Gas Site", %{eve_id: "GONE-01", deleted: true})

    hidden = create_map_system(map.id, %{solar_system_id: 31_000_004, visible: false})
    sig(hidden, "Gas Site", %{eve_id: "HIDE-01"})

    other_map = create_map(%{owner_id: character.id})
    other = create_map_system(other_map.id, %{solar_system_id: 31_000_005})
    sig(other, "Gas Site", %{eve_id: "OTHR-01"})

    assert Enum.map(MapSignatures.for_map(map.id), & &1.eve_id) == ["KEEP-01"]
  end

  test "event reply is empty until the map has loaded" do
    socket = %Phoenix.LiveView.Socket{assigns: %{__changed__: %{}, map_loaded?: false}}

    assert {:reply, %{loaded: false, signatures: []}, ^socket} =
             MapSignatures.handle_event(%{}, socket)
  end
end
