defmodule WandererApp.Hpwhs.ServerSettings do
  @moduledoc """
  hpwhs fork addition (not in upstream Wanderer).

  Server-wide settings changed by a server admin on the Admin page, stored in the
  `hpwhs_server_settings` table, one row per key. Each value is a JSON map encrypted with
  `WandererApp.Vault` (the CLOAK_KEY that also protects the Discord webhooks), so secrets
  such as the Skyhooks bridge key are never stored in plain text. Nothing is cached: each
  read is one primary-key lookup, and no decrypted secret is kept in memory.
  """

  use Ecto.Schema

  import Ecto.Query, only: [from: 2]

  alias WandererApp.Repo

  @primary_key {:key, :string, autogenerate: false}
  schema "hpwhs_server_settings" do
    field :value, :binary, redact: true
    timestamps(type: :utc_datetime_usec)
  end

  @doc "The setting's map, or nil when it is not set (or cannot be read)."
  def get(key) when is_binary(key) do
    with %__MODULE__{value: value} <- Repo.get(__MODULE__, key),
         {:ok, json} <- WandererApp.Vault.decrypt(value),
         {:ok, %{} = map} <- Jason.decode(json) do
      map
    else
      _ -> nil
    end
  rescue
    _ -> nil
  end

  @doc "Saves the setting's map, encrypted."
  def put(key, %{} = map) when is_binary(key) do
    value = map |> Jason.encode!() |> WandererApp.Vault.encrypt!()
    now = DateTime.utc_now()

    %__MODULE__{key: key, value: value, inserted_at: now, updated_at: now}
    |> Repo.insert(
      on_conflict: [set: [value: value, updated_at: now]],
      conflict_target: :key
    )
    |> case do
      {:ok, _} -> :ok
      {:error, _} -> {:error, :not_saved}
    end
  end

  @doc "Removes the setting."
  def delete(key) when is_binary(key) do
    Repo.delete_all(from(s in __MODULE__, where: s.key == ^key))
    :ok
  end
end
