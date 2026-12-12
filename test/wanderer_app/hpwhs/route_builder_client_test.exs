defmodule WandererApp.Hpwhs.RouteBuilderClientTest do
  # hpwhs fork: Routes By must fail quietly, not crash the map page.
  use ExUnit.Case, async: false

  alias WandererApp.RouteBuilderClient

  @payload %{
    origin: 30_000_142,
    flag: "shortest",
    connections: [],
    avoid: [],
    count: 1,
    type: "trade_hubs",
    security_type: "both"
  }

  setup do
    old = Application.get_env(:wanderer_app, :custom_route_base_url)
    on_exit(fn -> Application.put_env(:wanderer_app, :custom_route_base_url, old) end)
    :ok
  end

  test "returns an error instead of raising when no route builder is configured" do
    Application.put_env(:wanderer_app, :custom_route_base_url, nil)
    assert {:error, :route_builder_not_configured} = RouteBuilderClient.find_closest(@payload)
  end

  test "returns an error instead of raising when the address is unusable" do
    Application.put_env(:wanderer_app, :custom_route_base_url, "not a url")
    assert {:error, _} = RouteBuilderClient.find_closest(@payload)
  end
end
