defmodule WandererApp.Hpwhs.TrackingPrompt do
  @moduledoc """
  hpwhs fork addition (not in upstream Wanderer).

  Upstream opens the "Track & Follow" window on every visit to a map for any
  user who may track there but tracks nothing. On maps listed in the
  environment variable `WANDERER_NO_TRACKING_PROMPT_MAPS` (comma-separated map
  slugs, e.g. `dragnet,other-map`) that automatic prompt is skipped, so a
  user can leave every character untracked and just look at the map.

  Nothing else changes: a map with "only tracked characters" switched on still
  prompts, and trying to edit a map without a tracked character still asks
  for one, because upstream attributes edits to a tracked character.
  """

  @env "WANDERER_NO_TRACKING_PROMPT_MAPS"

  @doc """
  Whether the tracking window should open on map load.

  `needs_tracking_setup` is upstream's own answer; `only_tracked_characters`
  is the map option of the same name.
  """
  def prompt?(needs_tracking_setup, map, only_tracked_characters) do
    cond do
      not needs_tracking_setup -> false
      only_tracked_characters -> true
      quiet_map?(map) -> false
      true -> true
    end
  end

  def quiet_map?(%{slug: slug}) when is_binary(slug), do: slug in quiet_slugs()
  def quiet_map?(_map), do: false

  def quiet_slugs do
    (System.get_env(@env) || "")
    |> String.split(",", trim: true)
    |> Enum.map(&String.trim/1)
    |> Enum.reject(&(&1 == ""))
  end
end
