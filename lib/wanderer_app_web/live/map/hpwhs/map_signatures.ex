defmodule WandererAppWeb.Hpwhs.MapSignatures do
  @moduledoc """
  hpwhs fork addition (not in upstream Wanderer).

  Backs the "Map Signatures" widget: `hpwhs_map_signatures` replies with every
  signature (deleted ones left out) in every visible system of the map, so you can
  find, say, all gas sites at once. The browser otherwise only holds the signatures
  of the system you have selected.

  Each signature: `eve_id`, `group`, `kind`, `name`, `type`, `description`,
  `updated_at` (ISO-8601 UTC), `solar_system_id` (the system it is in) and
  `linked_system_id`. The browser adds the system's name and temporary name from
  its own map data.
  """

  import Ecto.Query

  def handle_event(_body, %{assigns: %{map_id: map_id, map_loaded?: true}} = socket)
      when is_binary(map_id) do
    {:reply, %{loaded: true, signatures: for_map(map_id)}, socket}
  end

  def handle_event(_body, socket), do: {:reply, %{loaded: false, signatures: []}, socket}

  @doc "Every live signature in the map's visible systems."
  def for_map(map_id) do
    from(s in "map_system_signatures_v1",
      join: m in "map_system_v1",
      on: m.id == s.system_id,
      where: m.map_id == type(^map_id, Ecto.UUID) and m.visible == true and s.deleted == false,
      order_by: [asc: m.solar_system_id, asc: s.eve_id],
      select: %{
        eve_id: s.eve_id,
        group: s.group,
        kind: s.kind,
        name: s.name,
        type: s.type,
        description: s.description,
        updated_at: s.updated_at,
        solar_system_id: m.solar_system_id,
        linked_system_id: s.linked_system_id
      }
    )
    |> WandererApp.Repo.all()
    |> Enum.map(&Map.update!(&1, :updated_at, fn dt -> to_iso(dt) end))
  end

  # The column is `timestamp without time zone` holding UTC.
  defp to_iso(%NaiveDateTime{} = dt),
    do: dt |> DateTime.from_naive!("Etc/UTC") |> DateTime.to_iso8601()

  defp to_iso(_), do: nil
end
