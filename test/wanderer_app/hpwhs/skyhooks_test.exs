defmodule WandererApp.Hpwhs.SkyhooksTest do
  # hpwhs fork: the Skyhooks widget's jump search, settings and the Admin page's checks.
  use WandererApp.DataCase, async: false

  alias WandererApp.Hpwhs.{ServerSettings, Skyhooks}

  # 1 - 2 - 3 - 4, and 2 - 5
  @jumps [
    %{from_solar_system_id: 1, to_solar_system_id: 2},
    %{from_solar_system_id: 2, to_solar_system_id: 1},
    %{from_solar_system_id: 2, to_solar_system_id: 3},
    %{from_solar_system_id: 3, to_solar_system_id: 4},
    %{from_solar_system_id: 2, to_solar_system_id: 5}
  ]

  test "the gate graph links both ways without duplicates" do
    g = Skyhooks.build_graph(@jumps)
    assert Enum.sort(g[2]) == [1, 3, 5]
    assert g[4] == [3]
    assert g[1] == [2]
  end

  test "jump distances stop at the radius" do
    g = Skyhooks.build_graph(@jumps)
    assert Skyhooks.bfs(g, %{1 => 0}, [1], 0, 0) == %{1 => 0}
    assert Skyhooks.bfs(g, %{1 => 0}, [1], 0, 2) == %{1 => 0, 2 => 1, 3 => 2, 5 => 2}
    assert Skyhooks.bfs(g, %{1 => 0}, [1], 0, 10) == %{1 => 0, 2 => 1, 3 => 2, 5 => 2, 4 => 3}
  end

  test "without the bridge settings it says so" do
    url = System.get_env("HPWHS_SKYHOOKS_URL")
    token = System.get_env("HPWHS_SKYHOOKS_TOKEN")
    System.delete_env("HPWHS_SKYHOOKS_URL")
    System.put_env("HPWHS_SKYHOOKS_TOKEN", "  ")

    on_exit(fn ->
      if url,
        do: System.put_env("HPWHS_SKYHOOKS_URL", url),
        else: System.delete_env("HPWHS_SKYHOOKS_URL")

      if token,
        do: System.put_env("HPWHS_SKYHOOKS_TOKEN", token),
        else: System.delete_env("HPWHS_SKYHOOKS_TOKEN")
    end)

    refute Skyhooks.configured?()
    assert Skyhooks.nearby(30_000_142, 5) == {:error, :not_configured}
  end

  test "the bridge clock moves on while its answer is cached" do
    fetched = System.system_time(:millisecond) - 60_000

    now =
      Skyhooks.bridge_now(%{"generated_at" => "2026-12-21T07:37:25Z", "fetched_at_ms" => fetched})

    {:ok, t, _} = DateTime.from_iso8601(now)
    assert DateTime.diff(t, ~U[2026-12-21 07:37:25Z]) in 59..61
    assert Skyhooks.bridge_now(%{}) == nil
  end

  test "the map asks whether the widget should be shown" do
    url = System.get_env("HPWHS_SKYHOOKS_URL")
    token = System.get_env("HPWHS_SKYHOOKS_TOKEN")

    try do
      System.delete_env("HPWHS_SKYHOOKS_URL")

      assert WandererAppWeb.Hpwhs.Skyhooks.handle_event(%{"status" => true}, :socket) ==
               {:reply, %{ok: true, configured: false}, :socket}

      System.put_env("HPWHS_SKYHOOKS_URL", "http://bridge:8090")
      System.put_env("HPWHS_SKYHOOKS_TOKEN", "test-key")

      assert {:reply, %{configured: true}, :socket} =
               WandererAppWeb.Hpwhs.Skyhooks.handle_event(%{"status" => true}, :socket)
    after
      if url,
        do: System.put_env("HPWHS_SKYHOOKS_URL", url),
        else: System.delete_env("HPWHS_SKYHOOKS_URL")

      if token,
        do: System.put_env("HPWHS_SKYHOOKS_TOKEN", token),
        else: System.delete_env("HPWHS_SKYHOOKS_TOKEN")
    end
  end

  describe "the Admin page's settings" do
    setup do
      saved = for k <- ["HPWHS_SKYHOOKS_URL", "HPWHS_SKYHOOKS_TOKEN"], do: {k, System.get_env(k)}
      Enum.each(saved, fn {k, _} -> System.delete_env(k) end)

      on_exit(fn ->
        Enum.each(saved, fn
          {k, nil} -> System.delete_env(k)
          {k, v} -> System.put_env(k, v)
        end)
      end)
    end

    test "the key is stored encrypted and can be removed" do
      refute Skyhooks.configured?()

      :ok =
        ServerSettings.put("skyhooks_bridge", %{
          "url" => "https://b.example",
          "token" => "shk_secret"
        })

      %{rows: [[raw]]} =
        WandererApp.Repo.query!(
          "select value from hpwhs_server_settings where key = 'skyhooks_bridge'"
        )

      refute raw =~ "shk_secret"
      assert Skyhooks.source() == %{url: "https://b.example", token: "shk_secret", from: :admin}
      assert Skyhooks.admin_status() == %{from: :admin, url: "https://b.example"}
      assert Skyhooks.configured?()

      :ok = Skyhooks.remove_admin()
      refute Skyhooks.configured?()
    end

    test "the settings file wins over the Admin page" do
      :ok = ServerSettings.put("skyhooks_bridge", %{"url" => "https://b.example", "token" => "a"})
      System.put_env("HPWHS_SKYHOOKS_URL", "http://bridge:8090/")
      System.put_env("HPWHS_SKYHOOKS_TOKEN", "b")
      assert Skyhooks.source() == %{url: "http://bridge:8090", token: "b", from: :env}
    end

    test "typed addresses must be https and must not lead to a private network" do
      assert Skyhooks.check_url("http://1.1.1.1") == {:error, :url_not_https}
      assert Skyhooks.check_url("bridge") == {:error, :url_invalid}
      assert Skyhooks.check_url("https://user@1.1.1.1") == {:error, :url_invalid}
      assert Skyhooks.check_url("https://127.0.0.1:8090") == {:error, :url_private}
      assert Skyhooks.check_url("https://10.1.2.3") == {:error, :url_private}
      assert Skyhooks.check_url("https://172.18.0.1") == {:error, :url_private}
      assert Skyhooks.check_url("https://192.168.1.172") == {:error, :url_private}
      assert Skyhooks.check_url("https://169.254.169.254") == {:error, :url_private}
      assert Skyhooks.check_url("https://[::1]") == {:error, :url_private}
      assert Skyhooks.check_url("https://[::ffff:127.0.0.1]") == {:error, :url_private}
      assert Skyhooks.check_url("https://[fd00::1]") == {:error, :url_private}
      assert Skyhooks.check_url("https://localhost") == {:error, :url_private}
      assert Skyhooks.check_url(" https://1.1.1.1/ ") == {:ok, "https://1.1.1.1"}
    end

    test "nothing is saved without a key or with a bad address" do
      assert Skyhooks.save_admin("https://1.1.1.1", "") == {:error, :no_key}
      assert Skyhooks.save_admin("https://127.0.0.1", "k") == {:error, :url_private}
      assert Skyhooks.save_admin("http://1.1.1.1", "k") == {:error, :url_not_https}
      refute Skyhooks.configured?()
    end

    test "a private address saved some other way is still refused when fetching" do
      :ok = ServerSettings.put("skyhooks_bridge", %{"url" => "https://127.0.0.1", "token" => "k"})
      WandererApp.Cache.delete("hpwhs_skyhooks_all")
      assert Skyhooks.nearby(30_000_142, 1) == {:error, :url_private}
    end
  end
end
