import Link from "next/link";
import type { ComponentProps } from "react";

/** Uses next/link for internal paths and a normal anchor for external ones. */
export default function SmartLink({ href, ...rest }: Omit<ComponentProps<"a">, "href"> & { href: string }) {
  if (href.startsWith("/")) return <Link href={href} {...rest} />;
  const external = href.startsWith("http");
  return <a href={href} {...(external ? { target: "_blank", rel: "noreferrer" } : {})} {...rest} />;
}
