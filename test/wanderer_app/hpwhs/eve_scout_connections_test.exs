defmodule WandererApp.Hpwhs.EveScoutConnectionsTest do
  use ExUnit.Case, async: true

  alias WandererApp.Hpwhs.EveScoutConnections

  @sig %{
    "id" => "80711",
    "signature_type" => "wormhole",
    "wh_exits_outward" => true,
    "wh_type" => "Q063",
    "max_ship_size" => "medium",
    "expires_at" => "2026-12-20T00:37:01.000Z",
    "out_system_name" => "Thera",
    "out_signature" => "OTF-488",
    "in_system_id" => 30_000_103,
    "in_system_name" => "Serad",
    "in_region_name" => "Derelik",
    "in_signature" => "ABS-616"
  }

  test "turns an EVE-Scout wormhole into a widget row" do
    row = EveScoutConnections.to_connection(@sig)

    assert row.id == "80711"
    assert row.system_id == 30_000_103
    assert row.system_name == "Serad"
    assert row.region_name == "Derelik"
    assert row.hub_signature == "OTF-488"
    assert row.system_signature == "ABS-616"
    assert row.wh_type == "Q063"
    assert row.wh_exits_outward == true
    assert row.ship_size == 1
    assert row.expires_at == "2026-12-20T00:37:01.000Z"
  end

  test "skips entries that are not wormholes or have no system" do
    assert EveScoutConnections.to_connection(%{@sig | "signature_type" => "combat"}) == nil
    assert EveScoutConnections.to_connection(Map.delete(@sig, "in_system_id")) == nil
  end

  test "maps EVE-Scout ship sizes to the map's sizes" do
    assert Enum.map(~w(small medium large xlarge capital other), &EveScoutConnections.ship_size/1) ==
             [0, 1, 2, 3, 4, nil]
  end

  test "only Thera and Turnur are accepted" do
    assert EveScoutConnections.get("jita") == {:error, :unknown_hub}
  end
end
