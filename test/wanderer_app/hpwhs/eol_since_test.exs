defmodule WandererApp.Hpwhs.EolSinceTest do
  use WandererApp.DataCase, async: false

  alias WandererApp.Hpwhs.EolSince

  setup do
    user = create_user()
    character = create_character(%{user_id: user.id})
    map = create_map(%{owner_id: character.id})
    %{map: map}
  end

  defp conn(map, attrs \\ %{}),
    do:
      create_map_connection(
        map.id,
        Map.merge(%{solar_system_source: 31_000_001, solar_system_target: 31_000_002}, attrs)
      )

  defp set_status(connection, new_status) do
    old = connection.time_status
    connection = %{connection | time_status: new_status}
    :ok = EolSince.track(connection, old)

    WandererApp.Repo.update_all(
      from(c in "map_chain_v1", where: c.id == type(^connection.id, Ecto.UUID)),
      set: [time_status: new_status]
    )

    connection
  end

  test "stamps the time a hole goes EOL (4H) and reports it", %{map: map} do
    c = conn(map) |> set_status(2)

    assert %{"31000001_31000002" => iso} = EolSince.for_map(map.id)
    assert {:ok, at, 0} = DateTime.from_iso8601(iso)
    assert DateTime.diff(DateTime.utc_now(), at) < 5
    assert c
  end

  test "keeps the first EOL time when going from 4H to 1H", %{map: map} do
    c = conn(map) |> set_status(2)
    first = EolSince.for_map(map.id)["31000001_31000002"]
    Process.sleep(1100)
    c |> set_status(1)

    assert EolSince.for_map(map.id)["31000001_31000002"] == first
  end

  test "forgets the time when set back to a longer lifetime", %{map: map} do
    conn(map) |> set_status(1) |> set_status(0)

    assert EolSince.for_map(map.id) == %{}

    custom_info =
      WandererApp.Repo.one(
        from(c in "map_chain_v1",
          where: c.map_id == type(^map.id, Ecto.UUID),
          select: c.custom_info
        )
      )

    assert custom_info == nil
  end

  test "ignores holes that aren't EOL and those without a known time", %{map: map} do
    conn(map, %{time_status: 4})
    conn(map, %{solar_system_target: 31_000_003, time_status: 2})

    assert EolSince.for_map(map.id) == %{}
  end

  test "falls back to upstream's 1H time", %{map: map} do
    c = conn(map, %{time_status: 1})
    time = ~U[2026-12-12 05:00:00.123456Z]
    WandererApp.Cache.put("map_#{map.id}:conn_#{c.id}:mark_eol_time", time)

    assert EolSince.for_map(map.id) == %{"31000001_31000002" => "2026-12-12T05:00:00Z"}
  end

  test "falls back to when the lifetime last changed, for holes marked 4H earlier", %{map: map} do
    c = conn(map, %{time_status: 2})
    WandererApp.Cache.put("map_#{map.id}:conn_#{c.id}:start_time", ~U[2026-12-12 03:30:00Z])

    assert EolSince.for_map(map.id) == %{"31000001_31000002" => "2026-12-12T03:30:00Z"}
  end

  test "keeps other custom info and never overwrites text that isn't JSON", %{map: map} do
    c = conn(map, %{custom_info: ~s({"note":"x"})}) |> set_status(2)

    info =
      WandererApp.Repo.one(
        from(r in "map_chain_v1", where: r.id == type(^c.id, Ecto.UUID), select: r.custom_info)
      )
      |> Jason.decode!()

    assert info["note"] == "x" and is_binary(info["hpwhs_eol_since"])

    odd = conn(map, %{solar_system_target: 31_000_009, custom_info: "not json"}) |> set_status(1)

    assert WandererApp.Repo.one(
             from(r in "map_chain_v1",
               where: r.id == type(^odd.id, Ecto.UUID),
               select: r.custom_info
             )
           ) == "not json"
  end
end
