defmodule WandererAppWeb.Hpwhs.TrackedCharactersTest do
  # hpwhs fork: the Tracked Characters widget is for map managers and admins only.
  use ExUnit.Case, async: true

  alias WandererAppWeb.Hpwhs.TrackedCharacters

  defp socket(permissions),
    do: %Phoenix.LiveView.Socket{
      assigns: %{__changed__: %{}, map_id: "map-1", user_permissions: permissions}
    }

  test "a member (no manage map) gets no list" do
    assert {:reply, %{allowed: false, characters: []}, _} =
             TrackedCharacters.handle_event(
               "hpwhs_tracked_characters",
               %{},
               socket(%{admin_map: false, manage_map: false})
             )
  end

  test "a member (no manage map) cannot untrack" do
    assert {:reply, %{ok: false, reason: "not_allowed"}, _} =
             TrackedCharacters.handle_event(
               "hpwhs_untrack_character",
               %{"character_id" => "abc"},
               socket(%{admin_map: false, manage_map: false})
             )
  end

  test "no permissions at all counts as not allowed" do
    assert {:reply, %{allowed: false}, _} =
             TrackedCharacters.handle_event(
               "hpwhs_tracked_characters",
               %{},
               %Phoenix.LiveView.Socket{assigns: %{__changed__: %{}}}
             )
  end

  describe "online?/1" do
    test "prefers the live value in the character cache" do
      id = "hpwhs-online-test-#{System.unique_integer([:positive])}"
      Cachex.put(:character_cache, id, %{id: id, online: true})
      on_exit(fn -> Cachex.del(:character_cache, id) end)

      assert TrackedCharacters.online?(%{id: id, online: false})
    end

    test "falls back to the database value when the cache has nothing" do
      id = "hpwhs-online-test-#{System.unique_integer([:positive])}"

      assert TrackedCharacters.online?(%{id: id, online: true})
      refute TrackedCharacters.online?(%{id: id, online: nil})
    end
  end
end
