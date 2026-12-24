import { Link, useMatches } from "@tanstack/react-router";
import { GalleryVerticalEnd } from "lucide-react";
import { useMemo } from "react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail
} from "@/components/ui/sidebar";
import packageJSON from "../../../package.json";

export function OptionPageSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const matches = useMatches();

  const activeRoute = useMemo(() => {
    const len = matches.length;
    if (len === 0) {
      return null;
    }
    return matches[len - 1];
  }, [matches]);

  return (
    <Sidebar {...props}>
      <SidebarHeader className="border-b h-16">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link to="/settings/base">
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                  <GalleryVerticalEnd className="size-4" />
                </div>
                <div className="flex flex-col gap-0.5 leading-none">
                  <span className="font-semibold truncate">{packageJSON.displayName}</span>
                  <span className="">{packageJSON.version}</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            <SidebarMenuItem key="settings">
              <SidebarMenuButton asChild>
                <div className="font-medium cursor-auto">设置</div>
              </SidebarMenuButton>
              <SidebarMenuSub>
                <SidebarMenuSubItem>
                  <SidebarMenuSubButton asChild isActive={activeRoute?.fullPath.startsWith("/settings/base")}>
                    <Link to="/settings/base">基本配置</Link>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
              </SidebarMenuSub>
            </SidebarMenuItem>
            <SidebarMenuItem key="posts">
              <SidebarMenuButton asChild isActive={activeRoute?.fullPath.startsWith("/posts")}>
                <Link to="/posts" className="font-medium">
                  文章
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem key="bookmarks">
              <SidebarMenuButton asChild isActive={activeRoute?.fullPath.startsWith("/bookmarks")}>
                <Link to="/bookmarks" className="font-medium">
                  智能书签
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem key="components">
              <SidebarMenuButton asChild>
                <div className="font-medium cursor-auto">组件</div>
              </SidebarMenuButton>
              <SidebarMenuSub>
                <SidebarMenuSubItem>
                  <SidebarMenuSubButton asChild isActive={activeRoute?.fullPath.startsWith("/museum")}>
                    <Link to="/museum">组件博物馆</Link>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
                {import.meta.env.DEV ? (
                  <SidebarMenuSubItem>
                    <SidebarMenuSubButton asChild isActive={activeRoute?.fullPath.startsWith("/lab")}>
                      <Link to="/lab">组件开发实验所</Link>
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                ) : null}
              </SidebarMenuSub>
            </SidebarMenuItem>
            <SidebarMenuItem key="about">
              <SidebarMenuButton asChild isActive={activeRoute?.fullPath.startsWith("/about")}>
                <Link to="/about" className="font-medium">
                  关于
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
