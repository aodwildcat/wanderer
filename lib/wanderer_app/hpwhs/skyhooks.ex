defmodule WandererApp.Hpwhs.Skyhooks do
  @moduledoc """
  hpwhs fork addition (not in upstream Wanderer).

  Raidable skyhooks near a system, for the Skyhooks map widget. The skyhook list and its
  value estimates come from the bridge (mapbridge), which serves them read-only at
  `GET <HPWHS_SKYHOOKS_URL>/api/skyhooks` with `Authorization: Bearer <HPWHS_SKYHOOKS_TOKEN>`.
  Which ones are "near" is worked out here, from Wanderer's own stargate data.

  Where the address and key come from (`source/0`): the server's settings file
  (`HPWHS_SKYHOOKS_URL` and `HPWHS_SKYHOOKS_TOKEN`) when both are set there, otherwise what a
  server admin saved on the Admin page (Admin -> Skyhooks bridge, `WandererApp.Hpwhs.ServerSettings`,
  encrypted). Without either the widget is hidden. An address typed on the Admin page must be
  https and must not lead to a private or local address; the settings file is trusted as is.
  The bridge's answer is kept for two minutes, so many open maps make at most one request
  every two minutes. The key is never logged or sent to the browser.
  """

  require Logger

  alias WandererApp.CachedInfo

  @cache_key "hpwhs_skyhooks_all"
  @ttl :timer.minutes(2)
  @graph_key {__MODULE__, :gate_graph}
  @max_radius 10
  @nullsec_class 9

  def max_radius, do: @max_radius

  @setting "skyhooks_bridge"
  @default_url "https://skyhooks.hpwhs.com"

  def default_url, do: @default_url

  @doc "True when the bridge address and key are set, in the settings file or on the Admin page."
  def configured?, do: source() != nil

  @doc """
  Where the bridge settings come from: `%{url, token, from: :env | :admin}`, or nil.
  The settings file wins when it has both values.
  """
  def source do
    case {blank_to_nil(System.get_env("HPWHS_SKYHOOKS_URL")),
          blank_to_nil(System.get_env("HPWHS_SKYHOOKS_TOKEN"))} do
      {url, token} when is_binary(url) and is_binary(token) ->
        %{url: String.trim_trailing(url, "/"), token: token, from: :env}

      _ ->
        case WandererApp.Hpwhs.ServerSettings.get(@setting) do
          %{"url" => url, "token" => token} when is_binary(url) and is_binary(token) ->
            %{url: url, token: token, from: :admin}

          _ ->
            nil
        end
    end
  end

  @doc "What the Admin page may show: where the settings come from and the address. Never the key."
  def admin_status do
    case source() do
      nil -> %{from: nil, url: nil}
      %{from: from, url: url} -> %{from: from, url: url}
    end
  end

  @doc """
  Saves the address and key from the Admin page, after the bridge has accepted them.
  A blank key keeps the saved one. Returns `{:ok, count}` (skyhooks the bridge listed) or
  `{:error, reason}`; nothing is saved on an error.
  """
  def save_admin(url, key) do
    key = blank_to_nil(key || "")

    saved =
      case WandererApp.Hpwhs.ServerSettings.get(@setting) do
        %{"token" => t} -> t
        _ -> nil
      end

    with {:ok, url} <- check_url(url),
         token when is_binary(token) <- key || saved || {:error, :no_key},
         {:ok, count} <- test_bridge(url, token),
         :ok <- WandererApp.Hpwhs.ServerSettings.put(@setting, %{"url" => url, "token" => token}) do
      WandererApp.Cache.delete(@cache_key)
      {:ok, count}
    end
  end

  @doc "Removes the address and key saved on the Admin page."
  def remove_admin do
    WandererApp.Hpwhs.ServerSettings.delete(@setting)
    WandererApp.Cache.delete(@cache_key)
    :ok
  end

  @doc """
  Asks the bridge for its list with this address and key, without the cache.
  `{:ok, count}`, or `{:error, :refused | :unreachable | :bad_response | reason from check_url}`.
  """
  def test_bridge(url, token) do
    with {:ok, body} <- fetch(%{url: url, token: token, from: :admin}) do
      {:ok, length(body["skyhooks"])}
    end
  end

  @doc """
  An address typed on the Admin page: https, a host name or address that does not lead to
  a private, local or reserved address. Returns `{:ok, url_without_trailing_slash}` or
  `{:error, :url_not_https | :url_invalid | :url_private | :url_unresolvable}`.
  """
  def check_url(url) when is_binary(url) do
    url = url |> String.trim() |> String.trim_trailing("/")

    case URI.parse(url) do
      %URI{scheme: "https", host: host, userinfo: nil, query: nil, fragment: nil}
      when is_binary(host) and host != "" ->
        case resolve(host) do
          [] -> {:error, :url_unresolvable}
          ips -> if Enum.any?(ips, &private_ip?/1), do: {:error, :url_private}, else: {:ok, url}
        end

      %URI{scheme: "https"} ->
        {:error, :url_invalid}

      %URI{scheme: s} when is_binary(s) ->
        {:error, :url_not_https}

      _ ->
        {:error, :url_invalid}
    end
  end

  def check_url(_), do: {:error, :url_invalid}

  defp resolve(host) do
    host = String.trim(host, "[") |> String.trim("]")

    case :inet.parse_address(String.to_charlist(host)) do
      {:ok, ip} ->
        [ip]

      _ ->
        for family <- [:inet, :inet6],
            {:ok, ips} <- [:inet.getaddrs(String.to_charlist(host), family)],
            ip <- ips,
            do: ip
    end
  end

  @doc false
  def private_ip?({a, b, _, _}) do
    a in [0, 10, 127] or (a == 169 and b == 254) or (a == 172 and b in 16..31) or
      (a == 192 and b == 168) or (a == 100 and b in 64..127) or a >= 224
  end

  def private_ip?({0, 0, 0, 0, 0, 0xFFFF, hi, lo}),
    do: private_ip?({div(hi, 256), rem(hi, 256), div(lo, 256), rem(lo, 256)})

  def private_ip?({0, 0, 0, 0, 0, 0, 0, a}) when a in [0, 1], do: true

  def private_ip?({a, _, _, _, _, _, _, _}),
    do: Bitwise.band(a, 0xFE00) == 0xFC00 or Bitwise.band(a, 0xFFC0) == 0xFE80 or a >= 0xFF00

  def private_ip?(_), do: true

  defp blank_to_nil(nil), do: nil

  defp blank_to_nil(v) do
    case String.trim(v) do
      "" -> nil
      v -> v
    end
  end

  @doc """
  Skyhooks within `radius` stargate jumps of `system_id`, nearest first, each with `jumps`.
  Returns `{:ok, %{origin_nullsec: bool, skyhooks: [...], as_of: iso | nil}}` or `{:error, reason}`.
  """
  def nearby(system_id, radius) when is_integer(system_id) and is_integer(radius) do
    radius = radius |> max(0) |> min(@max_radius)

    with %{} = source <- source() || {:error, :not_configured},
         {:ok, %{"skyhooks" => hooks} = body} <- all(source) do
      origin_nullsec = nullsec?(system_id)
      distances = within(system_id, radius)

      skyhooks =
        hooks
        |> Enum.flat_map(fn hook ->
          case Map.fetch(distances, to_int(hook["system_id"])) do
            {:ok, jumps} -> [hook |> Map.put("jumps", jumps)]
            :error -> []
          end
        end)
        |> Enum.sort_by(&{&1["jumps"], -(to_number(&1["est_value"]) || 0)})

      {:ok,
       %{
         origin_nullsec: origin_nullsec,
         skyhooks: skyhooks,
         as_of: body["raid_poll_at"],
         generated_at: bridge_now(body),
         ready: body["ready"] != false
       }}
    end
  end

  def nearby(_system_id, _radius), do: {:error, :bad_request}

  @doc "The bridge's full skyhook list (cached for two minutes)."
  def all(source) do
    case WandererApp.Cache.get(@cache_key) do
      nil ->
        with {:ok, body} <- fetch(source) do
          body = Map.put(body, "fetched_at_ms", System.system_time(:millisecond))
          WandererApp.Cache.put(@cache_key, body, ttl: @ttl)
          {:ok, body}
        end

      body ->
        {:ok, body}
    end
  end

  defp fetch(%{url: url, token: token, from: from}) do
    # An address from the Admin page is checked again on every call (its DNS may change).
    with {:ok, url} <- if(from == :env, do: {:ok, url}, else: check_url(url)) do
      request(url, token)
    end
  end

  defp request(url, token) do
    case Req.get(url <> "/api/skyhooks",
           headers: [{"authorization", "Bearer " <> token}],
           retry: false,
           redirect: false,
           connect_options: [timeout: 5_000],
           receive_timeout: 10_000
         ) do
      {:ok, %{status: 200, body: %{"skyhooks" => hooks} = body}} when is_list(hooks) ->
        {:ok, body}

      {:ok, %{status: status}} when status in [401, 403, 404] ->
        Logger.warning("hpwhs skyhooks: the bridge refused this server (HTTP #{status})")
        {:error, :refused}

      {:ok, %{status: status}} ->
        Logger.warning("hpwhs skyhooks: bridge answered HTTP #{status}")
        {:error, :bad_response}

      {:error, reason} ->
        Logger.warning("hpwhs skyhooks: bridge unreachable: #{inspect(reason)}")
        {:error, :unreachable}
    end
  end

  # The bridge's clock now: its answer time plus how long ago we got that answer (it may be
  # cached), so the widget's raid window countdowns follow the bridge.
  @doc false
  def bridge_now(%{"generated_at" => g, "fetched_at_ms" => fetched}) when is_binary(g) do
    case DateTime.from_iso8601(g) do
      {:ok, t, _} ->
        t
        |> DateTime.add(System.system_time(:millisecond) - fetched, :millisecond)
        |> DateTime.to_iso8601()

      _ ->
        nil
    end
  end

  def bridge_now(_body), do: nil

  @doc "True for null-security k-space (Wanderer's system class 9)."
  def nullsec?(system_id) do
    case CachedInfo.get_system_static_info(system_id) do
      {:ok, %{system_class: @nullsec_class}} -> true
      _ -> false
    end
  end

  @doc "Map of system id => stargate jumps from `origin`, for every system within `radius`."
  def within(origin, radius), do: bfs(graph(), %{origin => 0}, [origin], 0, radius)

  @doc false
  def bfs(_graph, seen, _frontier, depth, radius) when depth >= radius, do: seen
  def bfs(_graph, seen, [], _depth, _radius), do: seen

  def bfs(graph, seen, frontier, depth, radius) do
    {seen, next} =
      Enum.reduce(frontier, {seen, []}, fn id, acc ->
        graph
        |> Map.get(id, [])
        |> Enum.reduce(acc, fn n, {s, nx} ->
          if Map.has_key?(s, n), do: {s, nx}, else: {Map.put(s, n, depth + 1), [n | nx]}
        end)
      end)

    bfs(graph, seen, next, depth + 1, radius)
  end

  # Stargate links never change while the server runs: build the graph once.
  defp graph do
    case :persistent_term.get(@graph_key, nil) do
      nil ->
        {:ok, jumps} = CachedInfo.get_solar_system_jumps()
        g = build_graph(jumps)
        :persistent_term.put(@graph_key, g)
        g

      g ->
        g
    end
  end

  @doc false
  def build_graph(jumps) do
    jumps
    |> Enum.reduce(%{}, fn %{from_solar_system_id: a, to_solar_system_id: b}, g ->
      g
      |> Map.update(a, [b], &[b | &1])
      |> Map.update(b, [a], &[a | &1])
    end)
    |> Map.new(fn {k, v} -> {k, Enum.uniq(v)} end)
  end

  defp to_int(v) when is_integer(v), do: v

  defp to_int(v) when is_binary(v) do
    case Integer.parse(v) do
      {i, _} -> i
      :error -> nil
    end
  end

  defp to_int(_), do: nil

  defp to_number(v) when is_number(v), do: v
  defp to_number(_), do: nil
end
