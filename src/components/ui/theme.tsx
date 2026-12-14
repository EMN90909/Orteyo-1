"use client";

import { createTheme, MantineProvider, type MantineColorsTuple } from "@mantine/core";
import type { ReactNode } from "react";

const emerald: MantineColorsTuple = [
  "#eff8f3", "#dcefe3", "#b8dfc8", "#91cdae", "#65b58f",
  "#40996f", "#237e58", "#146447", "#104e38", "#0b3828",
];

export const orteyoTheme = createTheme({
  colors: { emerald },
  primaryColor: "emerald",
  primaryShade: 7,
  black: "#141714",
  white: "#ffffff",
  defaultRadius: "sm",
  fontFamily: "Arial, Helvetica, sans-serif",
  fontFamilyMonospace: "ui-monospace, SFMono-Regular, Consolas, monospace",
  headings: { fontWeight: "600", fontFamily: "Arial, Helvetica, sans-serif" },
  radius: { xs: "4px", sm: "6px", md: "8px", lg: "12px", xl: "16px" },
  components: {
    Button: { defaultProps: { radius: "sm", size: "sm" } },
    Paper: { defaultProps: { radius: "md", shadow: "none" } },
    TextInput: { defaultProps: { radius: "sm", size: "md" } },
    NativeSelect: { defaultProps: { radius: "sm", size: "md" } },
    Textarea: { defaultProps: { radius: "sm", size: "md" } },
    Badge: { defaultProps: { radius: "sm", size: "md" } },
  },
});

export function OrteyoProvider({ children }: { children: ReactNode }) {
  return <MantineProvider theme={orteyoTheme} forceColorScheme="light">{children}</MantineProvider>;
}
