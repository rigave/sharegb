import prisma from "../config/prisma.js";
import catchAsync from "../middlewares/catchAsync.js";
import AppError from "../middlewares/appError.js";
import { FILE_TTL_DAYS } from "../config/constants.js";
import { serializeLink } from "../utils/serializers.js";

const normalizeUrl = (raw) => {
  let value = String(raw ?? "").trim();

  if (!value) throw new AppError("Please enter a link to share.", 400);

  if (!/^[a-z][a-z0-9+.-]*:/i.test(value)) {
    value = `https://${value}`;
  }

  let parsed;

  try {
    parsed = new URL(value);
  } catch {
    throw new AppError("Enter a valid link, for example https://example.com", 400);
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new AppError("Only http and https links can be shared.", 400);
  }

  if (!parsed.hostname) {
    throw new AppError("Enter a valid link, for example https://example.com", 400);
  }

  if (
    !parsed.hostname.includes(".") &&
    parsed.hostname !== "localhost" &&
    !parsed.hostname.startsWith("[")
  ) {
    throw new AppError(
      "Enter a complete link with a domain, for example https://example.com",
      400,
    );
  }

  const normalized = parsed.toString();

  if (normalized.length > 2048) {
    throw new AppError("This link is too long to share (maximum 2048 characters).", 400);
  }

  return parsed;
};

const cleanTitle = (raw, parsed) => {
  const title = String(raw ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 120);

  if (title) return title;

  return parsed.hostname.replace(/^www\./i, "") || "Shared link";
};

const findLink = async (id) => {
  if (typeof id !== "string" || !id) return null;
  return prisma.link.findUnique({ where: { id } });
};

export const createLink = catchAsync(async (req, res) => {
  const { url, title } = req.body ?? {};
  const parsed = normalizeUrl(url);
  const deleteCode = Math.floor(1000 + Math.random() * 9000).toString();

  const link = await prisma.link.create({
    data: {
      url: parsed.toString(),
      title: cleanTitle(title, parsed),
      host: parsed.hostname.replace(/^www\./i, ""),
      deleteCode,
      expiresAt: new Date(Date.now() + FILE_TTL_DAYS * 24 * 60 * 60 * 1000),
    },
  });

  res.status(201).json({
    status: "success",
    data: {
      link: serializeLink(link, { includeSensitive: true }),
      deleteCode,
    },
  });
});

export const getLinks = catchAsync(async (req, res) => {
  const links = await prisma.link.findMany({
    where: { expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });

  res.status(200).json({
    status: "success",
    data: {
      links: links.map((link) => serializeLink(link)),
    },
  });
});

export const getLink = catchAsync(async (req, res) => {
  const link = await findLink(req.params.id);

  if (!link) throw new AppError("Share link not found.", 404);
  if (link.expiresAt.getTime() <= Date.now()) {
    throw new AppError("This share link has expired.", 410);
  }

  res.status(200).json({
    status: "success",
    data: {
      link: serializeLink(link),
    },
  });
});

export const deleteLink = catchAsync(async (req, res) => {
  const { id } = req.params;
  const { code } = req.body ?? {};

  const link = await findLink(id);

  if (!link) throw new AppError("Share link not found.", 404);
  if (String(code ?? "") !== link.deleteCode) {
    throw new AppError("Invalid delete code!", 400);
  }

  await prisma.link.deleteMany({ where: { id: link.id } });

  res.status(204).end();
});
