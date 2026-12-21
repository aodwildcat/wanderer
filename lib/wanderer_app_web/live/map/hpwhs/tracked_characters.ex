defmodule WandererAppWeb.Hpwhs.TrackedCharacters do
  @moduledoc """
  hpwhs fork addition (not in upstream Wanderer).

  Backs the "Tracked Characters" map widget, for map managers and admins:

    * `hpwhs_tracked_characters` replies with every character currently tracked on the
      map (name, corp and alliance ticker, online or not).
    * `hpwhs_untrack_character` untracks one, the same way the map's Characters page
      does (saved setting, then the map server).

  Both need the manage map permission (managers, admins and the owner have it);
  anyone else gets `allowed: false`.
  """

  require Logger

  def handle_event("hpwhs_tracked_characters", _body, socket) do
    with {:ok, map_id} <- manager_map_id(socket),
         {:ok, settings} <- WandererApp.MapCharacterSettingsRepo.get_all_by_map(map_id) do
      ids = for s <- settings, s.tracked == true, do: s.character_id
      {:reply, %{allowed: true, characters: load_characters(ids)}, socket}
    else
      {:error, :not_allowed} ->
        {:reply, %{allowed: false, characters: []}, socket}

      error ->
        Logger.error("hpwhs tracked characters: #{inspect(error)}")
        {:reply, %{allowed: true, characters: [], error: true}, socket}
    end
  end

  def handle_event("hpwhs_untrack_character", %{"character_id" => character_id}, socket)
      when is_binary(character_id) do
    with {:ok, map_id} <- manager_map_id(socket),
         {:ok, settings} <- WandererApp.MapCharacterSettingsRepo.get_all_by_map(map_id),
         %{tracked: true} = setting <- Enum.find(settings, &(&1.character_id == character_id)),
         {:ok, _} <- WandererApp.MapCharacterSettingsRepo.untrack(setting) do
      WandererApp.Map.Server.untrack_characters(map_id, [character_id])
      {:reply, %{ok: true}, socket}
    else
      {:error, :not_allowed} ->
        {:reply, %{ok: false, reason: "not_allowed"}, socket}

      nil ->
        {:reply, %{ok: false, reason: "not_tracked"}, socket}

      %{} ->
        {:reply, %{ok: false, reason: "not_tracked"}, socket}

      error ->
        Logger.error("hpwhs untrack #{character_id}: #{inspect(error)}")
        {:reply, %{ok: false, reason: "error"}, socket}
    end
  end

  def handle_event(_event, _body, socket), do: {:reply, %{ok: false, allowed: false}, socket}

  defp manager_map_id(%{assigns: %{map_id: map_id, user_permissions: %{manage_map: true}}})
       when is_binary(map_id),
       do: {:ok, map_id}

  defp manager_map_id(_socket), do: {:error, :not_allowed}

  defp load_characters([]), do: []

  defp load_characters(ids) do
    case WandererApp.Api.Character.read(query: [filter: [id: [in: ids]]]) do
      {:ok, characters} ->
        characters
        |> Enum.map(fn c ->
          %{
            id: c.id,
            eve_id: c.eve_id,
            name: c.name,
            corporation_ticker: c.corporation_ticker,
            alliance_ticker: c.alliance_ticker,
            online: online?(c)
          }
        end)
        |> Enum.sort_by(&String.downcase(&1.name || ""))

      {:error, reason} ->
        Logger.error("hpwhs tracked characters: unable to load characters: #{inspect(reason)}")
        []
    end
  end

  # The character tracker keeps the live online flag in the character cache; the database
  # copy can lag behind, so prefer the cache and fall back to the database value.
  @doc false
  def online?(%{id: id} = character) do
    case Cachex.get(:character_cache, id) do
      {:ok, %{online: online}} when is_boolean(online) -> online
      _ -> Map.get(character, :online) == true
    end
  end
end
