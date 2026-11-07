"use client"

import { forwardRef } from "react";
import NextLink from "next/link";
import { Sidebar, useSidebar } from "@cloudflare/kumo/components/sidebar";
import { LinkProvider, type LinkComponentProps } from "@cloudflare/kumo/utils";
import { HouseIcon, LinkSimpleIcon } from "@phosphor-icons/react/dist/ssr";
import { Logo } from "@/components/logo";
import { SITE_NAME } from "@/lib/site";

// Route Kumo's menu links through Next so navigation stays client-side.
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- `to` is Kumo's legacy alias for href; drop it
const AppLink = forwardRef<HTMLAnchorElement, LinkComponentProps>(({ href = "", to, ...rest }, ref) => (
  <NextLink ref={ref} href={href} {...rest} />
));
AppLink.displayName = "AppLink";

type NavItem = { href: string; label: string; icon: typeof HouseIcon };

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Overview",
    items: [{ href: "/dashboard", label: "Home", icon: HouseIcon }],
  },
  {
    label: "Links",
    items: [{ href: "/dashboard/generate", label: "All links", icon: LinkSimpleIcon }],
  },
];

const AppSidebar = ({ pathname }: { pathname: string }) => {
  const { isMobile, setOpenMobile } = useSidebar();
  const current = pathname.replace(/\/$/, "") || "/";

  const handleNavigate = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <LinkProvider component={AppLink}>
      <Sidebar>
        <Sidebar.Header className="h-14 gap-2 px-[15px]">
          <NextLink
            href="/"
            aria-label={`${SITE_NAME} home`}
            className="flex min-w-0 items-center gap-1.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Logo size={24} />
            <span className="truncate text-[17px] font-medium tracking-[-0.02em] text-kumo-default transition-opacity group-data-[state=collapsed]/sidebar:opacity-0">
              {SITE_NAME}
            </span>
          </NextLink>
        </Sidebar.Header>

        <Sidebar.Content>
          {NAV_GROUPS.map((group) => (
            <Sidebar.Group key={group.label}>
              <Sidebar.GroupLabel>{group.label}</Sidebar.GroupLabel>
              <Sidebar.Menu>
                {group.items.map((item) => {
                  const active = current === item.href;
                  return (
                    <Sidebar.MenuButton
                      key={item.href}
                      href={item.href}
                      icon={item.icon}
                      tooltip={item.label}
                      active={active}
                      aria-current={active ? "page" : undefined}
                      onClick={handleNavigate}
                    >
                      {item.label}
                    </Sidebar.MenuButton>
                  );
                })}
              </Sidebar.Menu>
            </Sidebar.Group>
          ))}
        </Sidebar.Content>

        <Sidebar.Footer>
          <Sidebar.Trigger />
        </Sidebar.Footer>
      </Sidebar>
    </LinkProvider>
  );
};

export default AppSidebar;
