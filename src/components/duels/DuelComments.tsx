"use client";

import type { ComponentProps } from "react";
import { Comments } from "@/components/social/Comments";
import { DuelSidesProvider, type DuelSideNames } from "./duel-sides-context";

/** Comentarios de un duelo: los del catálogo con el duelo como objeto y los nombres de sus lados para «votó por X». */
export function DuelComments({ sides, ...props }: Omit<ComponentProps<typeof Comments>, "target"> & { sides: DuelSideNames }) {
  return (
    <DuelSidesProvider value={sides}>
      <Comments {...props} target="duel" />
    </DuelSidesProvider>
  );
}
