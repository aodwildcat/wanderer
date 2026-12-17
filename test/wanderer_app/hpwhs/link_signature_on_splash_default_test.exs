defmodule WandererApp.Hpwhs.LinkSignatureOnSplashDefaultTest do
  # hpwhs fork: "Link signature on splash" is on for new users.
  use ExUnit.Case, async: true

  alias WandererApp.MapUserSettingsRepo

  test "on for a user with no saved settings" do
    assert {:ok, %{"link_signature_on_splash" => true}} = MapUserSettingsRepo.to_form_data(nil)
  end

  test "saved settings are kept as they are" do
    assert {:ok, %{"link_signature_on_splash" => false}} =
             MapUserSettingsRepo.to_form_data(%{settings: ~s({"link_signature_on_splash":false})})
  end
end
