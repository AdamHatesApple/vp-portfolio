"use client";

import { VERCEL_STEGA_REGEX, vercelStegaDecode, vercelStegaSplit } from "@vercel/stega";
import { useEffect } from "react";

const marked = (value: string) => {
  VERCEL_STEGA_REGEX.lastIndex = 0;
  return VERCEL_STEGA_REGEX.test(value);
};

/**
 * Only inside the Studio's Preview. There each text carries a long run of invisible characters
 * that says which field it came from. Letter-spacing is added to every one of them, so spaced
 * labels were pushed far apart and tight headlines pulled over each other. This takes the
 * invisible run out of the text and keeps the same information on the element instead,
 * where the click-to-edit overlay reads it just the same.
 */
export default function PreviewTextFix() {
  useEffect(() => {
    const owner = new WeakMap<Element, Node>();
    const clean = (node: Node) => {
      const value = node.nodeValue;
      const parent = node.parentElement;
      if (!value || !parent || !marked(value)) return;
      if (parent.closest("script,style,sanity-visual-editing")) return;
      const holder = owner.get(parent);
      // a second marked text in the same element keeps its own marker
      if (holder && holder !== node && holder.parentElement === parent) return;
      if (!holder && (parent.dataset.sanity || parent.dataset.sanityEditInfo)) return;
      const info = vercelStegaDecode(value);
      if (!info) return;
      parent.dataset.sanityEditInfo = JSON.stringify(info);
      owner.set(parent, node);
      node.nodeValue = vercelStegaSplit(value).cleaned;
    };
    const sweep = (root: Node) => {
      if (root.nodeType === Node.TEXT_NODE) return clean(root);
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const found: Node[] = [];
      while (walker.nextNode()) found.push(walker.currentNode);
      found.forEach(clean);
    };
    sweep(document.body);
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === "characterData") clean(record.target);
        else record.addedNodes.forEach(sweep);
      }
    });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true });
    return () => observer.disconnect();
  }, []);
  return null;
}
