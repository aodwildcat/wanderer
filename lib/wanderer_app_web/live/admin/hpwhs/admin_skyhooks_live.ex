defmodule WandererAppWeb.Hpwhs.AdminSkyhooksLive do
  @moduledoc """
  hpwhs fork addition (not in upstream Wanderer).

  Admin -> Skyhooks bridge (/admin/skyhooks), server admins only (the admin live_session).
  Sets the bridge address and key the Skyhooks widget reads from, so a server does not need
  HPWHS_SKYHOOKS_URL and HPWHS_SKYHOOKS_TOKEN in its settings file. The key is stored
  encrypted, never sent back to the browser, and only saved once the bridge accepts it.
  When the settings file has both values they win, and this page only shows that.
  """

  use WandererAppWeb, :live_view

  alias WandererApp.Hpwhs.Skyhooks

  @impl true
  def mount(_params, _session, socket) do
    {:ok, socket |> assign(result: nil, busy: false) |> load()}
  end

  defp load(socket) do
    status = Skyhooks.admin_status()

    assign(socket,
      status: status,
      url_value: status.url || Skyhooks.default_url(),
      page_title: "Admin - Skyhooks bridge"
    )
  end

  @impl true
  def handle_event("save", %{"url" => url} = params, socket) do
    key = Map.get(params, "password", "")
    socket = assign(socket, url_value: url)

    result =
      case Skyhooks.save_admin(url, key) do
        {:ok, n} ->
          {:ok,
           "Saved. The bridge accepted the key and lists #{n} skyhooks. " <>
             "The Skyhooks widget is now available on every map here (reload open maps to see it)."}

        {:error, reason} ->
          {:error, "Not saved: " <> explain(reason)}
      end

    {:noreply, socket |> assign(result: result) |> load() |> assign(url_value: url)}
  end

  def handle_event("test", _params, socket) do
    result =
      case Skyhooks.source() do
        nil ->
          {:error, "Nothing is saved yet."}

        %{url: url, token: token} ->
          case Skyhooks.test_bridge(url, token) do
            {:ok, n} -> {:ok, "Working: the bridge accepted the key and lists #{n} skyhooks."}
            {:error, reason} -> {:error, explain(reason)}
          end
      end

    {:noreply, assign(socket, result: result)}
  end

  def handle_event("remove", _params, socket) do
    :ok = Skyhooks.remove_admin()

    {:noreply,
     socket
     |> assign(result: {:ok, "Removed. The Skyhooks widget is hidden on this server again."})
     |> load()}
  end

  @doc false
  def explain(:refused),
    do:
      "the bridge refused this key. Check it was copied whole, and that this server is " <>
        "switched on in the bridge's whitelist (and, if it lists addresses, that this server's address is one of them)."

  def explain(:unreachable), do: "the bridge could not be reached at that address."
  def explain(:bad_response), do: "that address answered, but not like a skyhook bridge."
  def explain(:no_key), do: "enter the key."
  def explain(:url_not_https), do: "the address must start with https://"

  def explain(:url_invalid),
    do: "that is not a valid address (example: #{Skyhooks.default_url()})."

  def explain(:url_unresolvable), do: "that address's name could not be found."

  def explain(:url_private),
    do: "that address leads to a private or local network, which this page does not allow."

  def explain(:not_saved), do: "the database refused the change; see the server log."
  def explain(other), do: "unexpected error (#{inspect(other)})."

  @impl true
  def render(assigns) do
    ~H"""
    <main class="w-full h-full col-span-2 lg:col-span-1 p-4 pl-20 overflow-auto">
      <div class="page-content">
        <div class="container-fluid px-[0.625rem] max-w-3xl">
          <div class="md:flex items-center justify-between px-[2px] pb-6">
            <h4 class="text-[18px] font-medium text-gray-800 grow dark:text-gray-100">
              Admin - Skyhooks bridge
            </h4>
            <.link navigate={~p"/admin"} class="btn btn-ghost btn-sm">
              <.icon name="hero-arrow-left-solid" class="w-4 h-4" /> Back to Admin
            </.link>
          </div>

          <div class="card dark:bg-zinc-800 dark:border-zinc-600">
            <div class="card-body gap-4">
              <p class="text-sm text-gray-400">
                The Skyhooks map widget shows raidable skyhooks near a nullsec system, with value
                estimates from a skyhook bridge. Enter the bridge's address and the key its owner
                gave this server. Until a working key is saved, the widget is hidden on this server.
              </p>

              <div class="text-sm">
                <span class="text-gray-400">Status:</span>
                <span :if={@status.from == nil} class="text-yellow-400">
                  not set up (widget hidden)
                </span>
                <span :if={@status.from == :admin} class="text-green-400">
                  key saved here, using {@status.url}
                </span>
                <span :if={@status.from == :env} class="text-green-400">
                  set in the server's settings file, using {@status.url}
                </span>
              </div>

              <p :if={@status.from == :env} class="text-sm text-gray-400">
                HPWHS_SKYHOOKS_URL and HPWHS_SKYHOOKS_TOKEN in the server's settings file take
                priority. To manage the key here instead, remove those two lines and restart Wanderer.
              </p>

              <form
                :if={@status.from != :env}
                phx-submit="save"
                class="flex flex-col gap-3"
                autocomplete="off"
              >
                <label class="flex flex-col gap-1">
                  <span class="text-sm">Bridge address</span>
                  <input
                    type="text"
                    name="url"
                    value={@url_value}
                    class="input input-bordered input-sm w-full"
                    placeholder={Skyhooks.default_url()}
                  />
                </label>
                <label class="flex flex-col gap-1">
                  <span class="text-sm">
                    Key
                    <span :if={@status.from == :admin} class="text-gray-400">
                      (a key is saved; leave blank to keep it, or paste a new one to replace it)
                    </span>
                  </span>
                  <input
                    type="password"
                    name="password"
                    value=""
                    class="input input-bordered input-sm w-full"
                    autocomplete="new-password"
                    placeholder={if @status.from == :admin, do: "saved (hidden)", else: "shk_..."}
                  />
                </label>
                <div class="flex gap-2">
                  <button
                    type="submit"
                    class="btn btn-sm btn-primary"
                    phx-disable-with="Checking with the bridge..."
                  >
                    Test and save
                  </button>
                  <button
                    :if={@status.from == :admin}
                    type="button"
                    class="btn btn-sm"
                    phx-click="test"
                    phx-disable-with="Testing..."
                  >
                    Test saved key
                  </button>
                  <button
                    :if={@status.from == :admin}
                    type="button"
                    class="btn btn-sm btn-error btn-outline"
                    phx-click="remove"
                    data-confirm="Remove the saved key? The Skyhooks widget will be hidden on this server."
                  >
                    Remove
                  </button>
                </div>
              </form>

              <button
                :if={@status.from == :env}
                type="button"
                class="btn btn-sm w-fit"
                phx-click="test"
              >
                Test
              </button>

              <div
                :if={@result}
                class={[
                  "text-sm p-2 rounded",
                  elem(@result, 0) == :ok && "bg-green-900/40 text-green-300",
                  elem(@result, 0) == :error && "bg-red-900/40 text-red-300"
                ]}
              >
                {elem(@result, 1)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
    """
  end
end
