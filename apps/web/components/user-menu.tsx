"use client"

import { Menu } from "@base-ui/react/menu";

// Account menu in the style of dash.cloudflare.com: the email as a quiet header, then actions.
const UserMenu = ({
  username,
  email,
  onLogout,
  loggingOut,
}: {
  username: string;
  email: string;
  onLogout: () => void;
  loggingOut: boolean;
}) => (
  <Menu.Root>
    <Menu.Trigger
      aria-label={`Account: ${email}`}
      className="flex size-8 cursor-pointer items-center justify-center rounded-full bg-kumo-contrast text-xs font-medium text-kumo-inverse uppercase outline-none ring-offset-2 ring-offset-kumo-base transition-shadow hover:ring-2 hover:ring-kumo-line focus-visible:ring-2 focus-visible:ring-ring data-popup-open:ring-2 data-popup-open:ring-kumo-line"
    >
      {username.charAt(0)}
    </Menu.Trigger>
    <Menu.Portal>
      <Menu.Positioner side="bottom" align="end" sideOffset={8} className="z-50 outline-none">
        <Menu.Popup className="min-w-56 origin-(--transform-origin) rounded-lg bg-kumo-base p-1 text-sm text-kumo-default shadow-lg ring ring-kumo-line outline-none transition-[scale,opacity] duration-100 data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0">
          <p className="truncate px-2.5 py-2 text-[13px] text-kumo-subtle">{email}</p>
          <Menu.Separator className="my-1 h-px bg-kumo-line" />
          <Menu.Item
            disabled={loggingOut}
            onClick={onLogout}
            className="flex h-8 cursor-pointer items-center rounded-md px-2.5 text-kumo-danger outline-none data-disabled:cursor-wait data-disabled:opacity-60 data-highlighted:bg-kumo-danger-tint"
          >
            {loggingOut ? "Logging out…" : "Log out"}
          </Menu.Item>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
);

export default UserMenu;
