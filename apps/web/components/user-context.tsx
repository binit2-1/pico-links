"use client"

import { createContext, useContext } from "react";
import type { UserMe } from "@/types/user";

const UserContext = createContext<UserMe | null>(null);

export const UserProvider = UserContext.Provider;

export const useUser = () => {
  const user = useContext(UserContext);
  if (!user) throw new Error("useUser must be used inside the dashboard shell");
  return user;
};
