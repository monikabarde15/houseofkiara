// src/components/LYP/utils/generators.ts

import { getPhoneDigits } from "./validators";

export const generateSlug = (
  name: string,
  existingSlugs: string[] = [],
): string => {
  if (!name) return "";

  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (!base) return "";

  if (!existingSlugs.includes(base)) {
    return base;
  }

  let counter = 2;
  while (existingSlugs.includes(`${base}-${counter}`)) {
    counter++;
  }
  return `${base}-${counter}`;
};

export const generateSKU = (
  _designer: string = "",
  existingSKUs: string[] = [],
  _fallback: string = "",
): string => {
  const existingSet = new Set<string>();
  let maxNum = 10000;

  for (const raw of existingSKUs) {
    const trimmed = String(raw || "").trim();
    if (!trimmed) continue;
    existingSet.add(trimmed.toUpperCase());
    const match = trimmed.match(/^HOK-([1-9]\d*)$/i);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }

  let nextNum = maxNum + 1;
  let candidate = `HOK-${nextNum}`;
  while (existingSet.has(candidate.toUpperCase())) {
    nextNum += 1;
    candidate = `HOK-${nextNum}`;
  }
  return candidate;
};

export const generateSubId = (
  existingIds: string[] = [],
  year: number = new Date().getFullYear(),
): string => {
  const prefix = `SUB-${year}-`;
  let maxNum = 0;

  const regex = new RegExp(`^SUB-${year}-(\\d{3})$`);

  for (const id of existingIds) {
    const match = id.match(regex);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  }

  const nextNum = maxNum + 1;
  const padded = String(nextNum).padStart(3, "0");

  return `${prefix}${padded}`;
};

export const generateWhatsAppLink = (
  phone: string,
  message?: string,
): string | null => {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (!digits || digits.length < 10) return null;
  if (digits.length === 10) {
    digits = `91${digits}`;
  }

  let url = `https://wa.me/${digits}`;
  if (message) {
    url += `?text=${encodeURIComponent(message)}`;
  }
  return url;
};

export const generateWhatsAppMessage = (
  firstName: string,
  template: string,
  ...args: string[]
): string => {
  if (!template) return "";

  let message = template
    .replace(/\{first\}/gi, firstName)
    .replace(/\{First\}/g, firstName);

  // Replace numbered placeholders
  args.forEach((arg, index) => {
    message = message.replace(new RegExp(`\\{${index}\\}`, "g"), arg);
  });

  return message;
};

export const getDefaultWhatsAppMessage = (firstName: string): string => {
  return `Hi ${firstName}, House of Kaira here.`;
};

export const generateSlugFromName = (name: string): string => {
  if (!name) return "";
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
};
