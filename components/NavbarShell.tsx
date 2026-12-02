"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Navbar from "@/components/Navbar";

const MobileMenu = dynamic(() => import("@/components/MobileMenu"), {
  ssr: false,
});

export default function NavbarShell() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <header>
        <Navbar menuOpen={menuOpen} onMenuToggle={() => setMenuOpen((v) => !v)} />
      </header>
      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}