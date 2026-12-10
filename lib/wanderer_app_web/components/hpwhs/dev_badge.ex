defmodule WandererAppWeb.Hpwhs.DevBadge do
  @moduledoc """
  hpwhs fork addition (not in upstream Wanderer).

  A thin orange strip along the top edge of the page, rendered only when the
  app runs in dev mode (`config :wanderer_app, environment: :dev`), so a development server can't be
  mistaken for production. In production it renders nothing.

  It is a <span> placed after the page content on purpose: assets/css/app.css
  gives `body > div:first-of-type` a 500px min-height meant for the app container.
  """
  use Phoenix.Component

  def dev_badge(assigns) do
    assigns = assign(assigns, :dev?, Application.get_env(:wanderer_app, :environment) == :dev)

    ~H"""
    <span
      :if={@dev?}
      id="hpwhs-dev-badge"
      title="Development server"
      style="position:fixed;top:0;left:0;right:0;height:3px;z-index:2147483647;display:block;pointer-events:none;background:#f59e0b;"
    >
    </span>
    """
  end
end
