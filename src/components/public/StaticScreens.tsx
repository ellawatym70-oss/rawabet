"use client";

import dynamic from "next/dynamic";
import { PublicViewLoading } from "./PublicView";

export const AboutScreen = dynamic(() => import("@/app/(public)/about/AboutContent"), {
  ssr: false,
  loading: PublicViewLoading,
});

export const ContactScreen = dynamic(() => import("@/app/(public)/contact/ContactContent"), {
  ssr: false,
  loading: PublicViewLoading,
});

export const EditorialPolicyScreen = dynamic(() => import("@/app/(public)/editorial-policy/EditorialPolicyContent"), {
  ssr: false,
  loading: PublicViewLoading,
});

export const DesignScreen = dynamic(() => import("@/app/design/DesignContent"), {
  ssr: false,
  loading: PublicViewLoading,
});
