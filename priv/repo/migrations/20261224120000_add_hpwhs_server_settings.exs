defmodule WandererApp.Repo.Migrations.AddHpwhsServerSettings do
  @moduledoc """
  hpwhs fork addition (not in upstream Wanderer).

  Server-wide settings that a server admin changes on the Admin page, one row per setting.
  `value` is encrypted with WandererApp.Vault (CLOAK_KEY), like the Discord webhooks.
  First use: the Skyhooks bridge address and key (Admin -> Skyhooks bridge).
  A new table only; no upstream table changes.
  """

  use Ecto.Migration

  def change do
    create table(:hpwhs_server_settings, primary_key: false) do
      add :key, :text, primary_key: true
      add :value, :binary, null: false

      timestamps(type: :utc_datetime_usec)
    end
  end
end
