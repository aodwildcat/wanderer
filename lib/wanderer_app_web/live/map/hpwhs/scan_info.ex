defmodule WandererAppWeb.Hpwhs.ScanInfo do
  @moduledoc """
  hpwhs fork addition (not in upstream Wanderer).

  Scan age and scan progress for every system on a map, for the "last scanned"
  tab on each system box. The browser only gets every signature of the system
  you have selected; at map load it gets just the unlinked wormholes of the
  others, which isn't enough to say when a system was last scanned. This
  answers that for all of them in one query.

  For each visible system with signatures (deleted ones left out):
    * `scanned_at`: newest signature `updated_at`, ISO-8601 UTC. Pasting the
      probe scanner window re-stamps every signature in it, so this is the time
      of the last paste.
    * `total`: number of signatures.
    * `identified`: signatures whose group is known (anything but a plain
      "Cosmic Signature"), i.e. scanned far enough to tell what it is.

  Idea from guarzo's and leesolway's forks.
  """

  import Ecto.Query

  @unidentified_group "Cosmic Signature"

  @doc """
  Handles the `hpwhs_scan_info` UI event: replies with the map's scan info, or with
  `loaded: false` while the map is still loading, so the browser asks again.
  """
  def handle_event(_body, %{assigns: %{map_id: map_id, map_loaded?: true}} = socket)
      when is_binary(map_id) do
    {:reply, %{loaded: true, systems: for_map(map_id)}, socket}
  end

  def handle_event(_body, socket), do: {:reply, %{loaded: false, systems: %{}}, socket}

  @doc "Scan info per solar system id (as a string key) for a map."
  def for_map(map_id) do
    from(s in "map_system_signatures_v1",
      join: m in "map_system_v1",
      on: m.id == s.system_id,
      where: m.map_id == type(^map_id, Ecto.UUID) and m.visible == true and s.deleted == false,
      group_by: m.solar_system_id,
      select: {
        m.solar_system_id,
        max(s.updated_at),
        count(s.id),
        fragment(
          "count(*) FILTER (WHERE ? IS NOT NULL AND ? <> ?)",
          s.group,
          s.group,
          ^@unidentified_group
        )
      }
    )
    |> WandererApp.Repo.all()
    |> Map.new(fn {solar_system_id, scanned_at, total, identified} ->
      {"#{solar_system_id}",
       %{scanned_at: to_iso(scanned_at), total: total, identified: identified}}
    end)
  end

  # The column is `timestamp without time zone` holding UTC.
  defp to_iso(%NaiveDateTime{} = dt),
    do: dt |> DateTime.from_naive!("Etc/UTC") |> DateTime.to_iso8601()

  defp to_iso(_), do: nil
end
