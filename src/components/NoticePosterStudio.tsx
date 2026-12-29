import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnnouncementCategory,
  ClubFormConfig,
} from '../types';
import {
  CLUB_CONFIG_EVENT,
  fetchClubFormConfigRemote,
  loadClubFormConfig,
  toBengaliNumber,
} from '../utils/clubConfigStore';
import { triggerImageDownload } from '../utils/joinFormPdf';
import {
  CheckCircle2,
  Copy,
  Download,
  FileImage,
  Megaphone,
  Send,
  Sparkles,
} from 'lucide-react';
import crestImage from '../assets/images/bondhon_club_crest_1793703027252.jpg';

interface NoticePosterStudioProps {
  canEditAdmin: boolean;
  onPublishAnnouncement?: (params: {
    title: string;
    body: string;
    category: AnnouncementCategory;
  }) => Promise<{ success: boolean; error?: string }>;
}

type PosterThemeId = 'navy' | 'sapphire' | 'emerald' | 'gold' | 'crimson';

interface PosterTheme {
  id: PosterThemeId;
  label: string;
  bgStart: string;
  bgEnd: string;
  accent: string;
  accentText: string;
  badgeBg: string;
  badgeText: string;
}

const POSTER_THEMES: PosterTheme[] = [
  {
    id: 'navy',
    label: 'Royal Navy',
    bgStart: '#0B162C',
    bgEnd: '#1E3A8A',
    accent: '#D6AC62',
    accentText: '#92400E',
    badgeBg: '#EFF6FF',
    badgeText: '#1D4ED8',
  },
  {
    id: 'sapphire',
    label: 'Sapphire',
    bgStart: '#0C2D57',
    bgEnd: '#0369A1',
    accent: '#38BDF8',
    accentText: '#0369A1',
    badgeBg: '#E0F2FE',
    badgeText: '#0369A1',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    bgStart: '#064E3B',
    bgEnd: '#047857',
    accent: '#34D399',
    accentText: '#065F46',
    badgeBg: '#ECFDF5',
    badgeText: '#047857',
  },
  {
    id: 'gold',
    label: 'Gold Executive',
    bgStart: '#3B2506',
    bgEnd: '#92400E',
    accent: '#F59E0B',
    accentText: '#92400E',
    badgeBg: '#FFFBEB',
    badgeText: '#B45309',
  },
  {
    id: 'crimson',
    label: 'Urgent Crimson',
    bgStart: '#4C0519',
    bgEnd: '#9F1239',
    accent: '#FB7185',
    accentText: '#9F1239',
    badgeBg: '#FFF1F2',
    badgeText: '#BE123C',
  },
];

interface NoticeTemplate {
  id: string;
  label: string;
  badge: string;
  theme: PosterThemeId;
  category: AnnouncementCategory;
  subject: string;
  body: string;
  highlight: string;
}

const NOTICE_TEMPLATES: NoticeTemplate[] = [
  {
    id: 'urgent_meeting',
    label: 'জরুরি সভা',
    badge: 'জরুরি বিজ্ঞপ্তি',
    theme: 'crimson',
    category: 'urgent',
    subject: 'সমিতির জরুরি সাধারণ সভা আহ্বান প্রসঙ্গে',
    body: 'সম্মানিত সকল সদস্যবৃন্দ,\nআসসালামু আলাইকুম। বন্ধুত্ব সমবায় সমিতির (Bondhon 2017) সার্বিক কার্যক্রম, চলমান বিনিয়োগ প্রকল্প ও ভবিষ্যৎ পরিকল্পনা নিয়ে আগামী শুক্রবার সন্ধ্যা ৭:০০ ঘটিকায় একটি জরুরি সাধারণ সভা অনুষ্ঠিত হবে।\n\nউক্ত সভায় সকল সদস্যকে যথাসময়ে উপস্থিত থাকার জন্য বিশেষভাবে অনুরোধ করা হলো।',
    highlight: 'স্থান: চরচান্দা খাসমহল বাজার · সময়: শুক্রবার সন্ধ্যা ৭:০০ টা',
  },
  {
    id: 'monthly_due',
    label: 'মাসিক কিস্তি রিমাইন্ডার',
    badge: 'মাসিক চাঁদা নোটিশ',
    theme: 'navy',
    category: 'finance',
    subject: 'মাসিক চাঁদা পরিশোধের শেষ তারিখ স্মরণিকা',
    body: 'প্রিয় সদস্যবৃন্দ,\nগঠনতন্ত্র অনুযায়ী প্রত্যেক সদস্যকে ইংরেজি মাসের ১২ তারিখের মধ্যে তার মাসিক চাঁদা (প্রতি শেয়ারে ৳৫০০) পরিশোধ করার জন্য বিনীত অনুরোধ জানানো যাচ্ছে।\n\n১২ তারিখের পর পরিশোধ করলে প্রতি শেয়ারে ৳৫০ বিলম্ব জরিমানা প্রযোজ্য হবে। বিকাশ/নগদ/রকেটে পাঠালে লেনদেনের খরচসহ পাঠাবেন।',
    highlight: 'শেষ তারিখ: চলতি মাসের ১২ তারিখ · প্রতি শেয়ারে ৳৫০০',
  },
  {
    id: 'project_update',
    label: 'প্রজেক্ট আপডেট',
    badge: 'বিনিয়োগ ও প্রকল্প',
    theme: 'emerald',
    category: 'event',
    subject: 'সমিতির নতুন বিনিয়োগ প্রকল্পের আপডেট',
    body: 'সকল সম্মানিত সদস্যদের অবগতির জন্য জানানো যাচ্ছে যে, আমাদের সমিতির যৌথ তহবিল থেকে নতুন একটি বিনিয়োগ প্রকল্প সফলভাবে শুরু করা হয়েছে।\n\nপ্রকল্পের ক্রয়মূল্য, অতিরিক্ত খরচ এবং লাভ-লোকসানের সম্পূর্ণ হিসাব সদস্য পোর্টালে স্বচ্ছভাবে আপডেট করা আছে।',
    highlight: 'বিস্তারিত দেখতে ওয়েবসাইটের Our Projects সেকশন ভিজিট করুন',
  },
  {
    id: 'new_fee_rule',
    label: 'নতুন নিয়ম (৳২৫০ ফি)',
    badge: 'গঠনতন্ত্র বিজ্ঞপ্তি',
    theme: 'gold',
    category: 'finance',
    subject: 'নতুন সদস্য ভর্তি ও নাম বৃদ্ধি ফি (৳২৫০)',
    body: 'কার্যনির্বাহী কমিটির সর্বসম্মত সিদ্ধান্তক্রমে জানানো যাচ্ছে যে, নতুন কোনো সদস্য যোগদান করতে অথবা বিদ্যমান সদস্য নতুন নাম বা শেয়ার বৃদ্ধি করতে হলে প্রতিবার ৳২৫০ ফি প্রযোজ্য হবে।\n\nউক্ত ফি সমিতির তহবিলে মুনাফা হিসেবে সংরক্ষিত হবে।',
    highlight: 'কার্যকর: অবিলম্বে · নতুন সদস্য ও শেয়ার বৃদ্ধির ক্ষেত্রে প্রযোজ্য',
  },
  {
    id: 'greeting',
    label: 'শুভেচ্ছা / উৎসব',
    badge: 'শুভেচ্ছা বার্তা',
    theme: 'sapphire',
    category: 'general',
    subject: 'সকল সদস্য ও পরিবারবর্গকে আন্তরিক শুভেচ্ছা',
    body: 'বন্ধুত্ব সমবায় সমিতি (Bondhon 2017)-এর সকল সদস্য, শুভাকাঙ্ক্ষী এবং তাদের পরিবারের সকলকে জানাই আন্তরিক শুভেচ্ছা ও ভালোবাসা।\n\nআমাদের বন্ধুত্ব, ঐক্য ও পারস্পরিক সহযোগিতা চির অটুট থাকুক। সবাই ভালো থাকুন, সুস্থ থাকুন।',
    highlight: 'ঐক্য, সততা ও সমৃদ্ধির পথে — Bondhon 2017',
  },
  {
    id: 'condolence',
    label: 'কল্যাণ / দোয়া বার্তা',
    badge: 'কল্যাণ ও দোয়া',
    theme: 'navy',
    category: 'general',
    subject: 'সদস্যের সুস্থতা / পরিবারের জন্য দোয়া কামনা',
    body: 'আমাদের প্রিয় বন্ধুত্ব সমবায় সমিতির একজন সম্মানিত সদস্য বা তার পরিবারের সদস্যের জন্য সকলের নিকট আন্তরিক দোয়া কামনা করা যাচ্ছে।\n\nমহান আল্লাহ তাআলা যেন দ্রুত সুস্থতা দান করেন এবং সকলকে হেফাজতে রাখেন — আমিন।',
    highlight: 'সমিতির পক্ষ থেকে আন্তরিক সহমর্মিতা ও দোয়া রইল',
  },
];

const FONT_STACK = "'Hind Siliguri', 'Noto Sans Bengali', 'SolaimanLipi', 'Kalpurush', system-ui, -apple-system, sans-serif";

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const paras = String(text || '').split(/\r?\n/);
  const lines: string[] = [];
  for (const p of paras) {
    if (!p.trim()) {
      lines.push('');
      continue;
    }
    const words = p.split(/\s+/).filter(Boolean);
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = `${current} ${words[i]}`;
      if (ctx.measureText(test).width <= maxW) {
        current = test;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

export const NoticePosterStudio: React.FC<NoticePosterStudioProps> = ({
  canEditAdmin,
  onPublishAnnouncement,
}) => {
  const [config, setConfig] = useState<ClubFormConfig>(() => loadClubFormConfig());
  const [activeTemplateId, setActiveTemplateId] = useState<string>(NOTICE_TEMPLATES[0].id);
  const [themeId, setThemeId] = useState<PosterThemeId>('navy');
  const [badge, setBadge] = useState<string>(NOTICE_TEMPLATES[0].badge);
  const [category, setCategory] = useState<AnnouncementCategory>(NOTICE_TEMPLATES[0].category);
  const [dateStr, setDateStr] = useState<string>(() => {
    const now = new Date();
    const d = String(now.getDate()).padStart(2, '0');
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const y = now.getFullYear();
    return toBengaliNumber(`${d}/${m}/${y} ইং`);
  });
  const [refNo, setRefNo] = useState<string>(() => {
    const now = new Date();
    return `BND/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [subject, setSubject] = useState<string>(NOTICE_TEMPLATES[0].subject);
  const [body, setBody] = useState<string>(NOTICE_TEMPLATES[0].body);
  const [highlight, setHighlight] = useState<string>(NOTICE_TEMPLATES[0].highlight);
  const [issuedBy, setIssuedBy] = useState<string>('পরিচালনা কমিটির পক্ষ থেকে');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const crestImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    void fetchClubFormConfigRemote().then((next) => setConfig(next));
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<ClubFormConfig>).detail;
      setConfig(detail || loadClubFormConfig());
    };
    window.addEventListener(CLUB_CONFIG_EVENT, onUpdated);
    return () => window.removeEventListener(CLUB_CONFIG_EVENT, onUpdated);
  }, []);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      crestImgRef.current = img;
      void renderPoster();
    };
    img.src = crestImage;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const theme = useMemo(
    () => POSTER_THEMES.find((t) => t.id === themeId) || POSTER_THEMES[0],
    [themeId]
  );

  const applyTemplate = (tpl: NoticeTemplate) => {
    setActiveTemplateId(tpl.id);
    setBadge(tpl.badge);
    setThemeId(tpl.theme);
    setCategory(tpl.category);
    setSubject(tpl.subject);
    setBody(tpl.body);
    setHighlight(tpl.highlight);
    setFeedback(null);
  };

  const renderPoster = async (): Promise<HTMLCanvasElement> => {
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      try {
        await document.fonts.ready;
      } catch {
        // continue with available fonts
      }
    }

    const W = 1200;
    const contentLeft = 88;
    const contentRight = W - 88;
    const contentW = contentRight - contentLeft;

    // Measure text height dynamically so long notices never clip
    const measureCanvas = document.createElement('canvas');
    const mctx = measureCanvas.getContext('2d')!;
    mctx.font = `700 38px ${FONT_STACK}`;
    const subjectLines = wrapText(mctx, subject || 'বিজ্ঞপ্তি', contentW - 40);
    mctx.font = `500 27px ${FONT_STACK}`;
    const bodyLines = wrapText(mctx, body || '', contentW - 72);
    const hasHighlight = Boolean(highlight.trim());
    mctx.font = `700 24px ${FONT_STACK}`;
    const highlightLines = hasHighlight ? wrapText(mctx, highlight.trim(), contentW - 90) : [];

    const headerH = 260;
    const bodyBoxTop = headerH + 64 + subjectLines.length * 52 + 48;
    const bodyBoxH = Math.max(250, 68 + bodyLines.length * 44);
    const highlightBoxH = hasHighlight ? Math.max(72, highlightLines.length * 36 + 34) : 0;
    const sigSectionH = 195;
    const H = Math.max(1350, bodyBoxTop + bodyBoxH + (hasHighlight ? highlightBoxH + 34 : 0) + sigSectionH + 92);

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;

    // Soft cream/white cooperative paper background
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, W, H);

    // Subtle geometric border frame
    ctx.strokeStyle = theme.bgStart;
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, W - 48, H - 48);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(36, 36, W - 72, H - 72);

    // Header banner
    const grad = ctx.createLinearGradient(36, 36, W - 36, headerH);
    grad.addColorStop(0, theme.bgStart);
    grad.addColorStop(1, theme.bgEnd);
    ctx.fillStyle = grad;
    ctx.fillRect(36, 36, W - 72, headerH - 36);

    // Gold/accent bottom strip on header
    ctx.fillStyle = theme.accent;
    ctx.fillRect(36, headerH, W - 72, 8);

    // Club crest on left
    const crestSize = 118;
    const crestX = contentLeft;
    const crestY = 90;
    ctx.save();
    ctx.beginPath();
    ctx.arc(crestX + crestSize / 2, crestY + crestSize / 2, crestSize / 2 + 4, 0, Math.PI * 2);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(crestX + crestSize / 2, crestY + crestSize / 2, crestSize / 2, 0, Math.PI * 2);
    ctx.clip();
    if (crestImgRef.current) {
      ctx.drawImage(crestImgRef.current, crestX, crestY, crestSize, crestSize);
    } else {
      ctx.fillStyle = '#0F1B33';
      ctx.fillRect(crestX, crestY, crestSize, crestSize);
    }
    ctx.restore();

    // Header text
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 42px ${FONT_STACK}`;
    ctx.fillText(config.clubName, crestX + crestSize + 30, 128);
    ctx.fillStyle = '#FDE68A';
    ctx.font = `500 23px ${FONT_STACK}`;
    ctx.fillText(config.clubSubtitle, crestX + crestSize + 30, 168);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = `500 19px ${FONT_STACK}`;
    ctx.fillText(`${config.address} · স্থাপিত: ${config.establishedDate}`, crestX + crestSize + 30, 204);

    // Ref & Date meta bar
    const metaY = headerH + 46;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#475569';
    ctx.font = `600 21px ${FONT_STACK}`;
    ctx.fillText(`স্মারক নং: ${refNo}`, contentLeft, metaY);

    ctx.textAlign = 'right';
    ctx.fillText(`তারিখ: ${dateStr}`, contentRight, metaY);

    // Category Badge pill centered above subject
    const badgeText = badge.trim() || 'অফিসিয়াল বিজ্ঞপ্তি';
    ctx.font = `700 22px ${FONT_STACK}`;
    const bW = Math.max(220, ctx.measureText(badgeText).width + 64);
    const bY = metaY + 26;
    drawRoundedRect(ctx, (W - bW) / 2, bY, bW, 48, 24);
    ctx.fillStyle = theme.badgeBg;
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = theme.badgeText;
    ctx.fillText(badgeText, W / 2, bY + 32);

    // Subject heading
    const subjStartY = bY + 96;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0F1B33';
    ctx.font = `700 38px ${FONT_STACK}`;
    subjectLines.forEach((line, idx) => {
      ctx.fillText(line, W / 2, subjStartY + idx * 52);
    });

    // Divider line under subject
    const divY = subjStartY + (subjectLines.length - 1) * 52 + 24;
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 140, divY);
    ctx.lineTo(W / 2 + 140, divY);
    ctx.stroke();

    // Body white card
    const cardY = divY + 30;
    drawRoundedRect(ctx, contentLeft, cardY, contentW, bodyBoxH, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Left accent bar on card
    ctx.fillStyle = theme.bgEnd;
    drawRoundedRect(ctx, contentLeft, cardY, 8, bodyBoxH, 4);
    ctx.fill();

    // Subtle faint watermark crest in body background
    if (crestImgRef.current) {
      ctx.save();
      ctx.globalAlpha = 0.045;
      ctx.drawImage(
        crestImgRef.current,
        W / 2 - 150,
        cardY + bodyBoxH / 2 - 150,
        300,
        300
      );
      ctx.restore();
    }

    // Body text
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1E293B';
    ctx.font = `500 27px ${FONT_STACK}`;
    bodyLines.forEach((line, idx) => {
      ctx.fillText(line, contentLeft + 42, cardY + 60 + idx * 44);
    });

    // Optional Highlight strip
    let afterCardY = cardY + bodyBoxH + 28;
    if (hasHighlight) {
      drawRoundedRect(ctx, contentLeft, afterCardY, contentW, highlightBoxH, 14);
      ctx.fillStyle = theme.badgeBg;
      ctx.fill();
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = theme.badgeText;
      ctx.font = `700 24px ${FONT_STACK}`;
      highlightLines.forEach((line, idx) => {
        ctx.fillText(line, W / 2, afterCardY + 44 + idx * 36);
      });
      afterCardY += highlightBoxH + 30;
    }

    // Unified Committee Issuer Footer (no individual signatures)
    const issuerBoxY = Math.max(afterCardY + 42, H - 205);
    const issuerBoxW = Math.min(contentW, 560);
    const issuerBoxX = (W - issuerBoxW) / 2;
    drawRoundedRect(ctx, issuerBoxX, issuerBoxY, issuerBoxW, 92, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = theme.accentText;
    ctx.font = `600 20px ${FONT_STACK}`;
    ctx.fillText('সর্বসম্মতিক্রমে প্রচারিত', W / 2, issuerBoxY + 34);
    ctx.fillStyle = '#0F1B33';
    ctx.font = `700 26px ${FONT_STACK}`;
    ctx.fillText(`${issuedBy.trim() || 'পরিচালনা কমিটির পক্ষ থেকে'}`, W / 2, issuerBoxY + 69);

    // Bottom footer bar
    ctx.fillStyle = theme.bgStart;
    ctx.fillRect(36, H - 82, W - 72, 46);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#F8FAFC';
    ctx.font = `600 18px ${FONT_STACK}`;
    ctx.fillText(
      `${config.clubName} · ${config.address}`,
      W / 2,
      H - 52
    );

    return canvas;
  };

  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      void renderPoster().then((canvas) => {
        if (alive) setPreviewUrl(canvas.toDataURL('image/png'));
      });
    }, 80);
    return () => {
      alive = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, themeId, badge, dateStr, refNo, subject, body, highlight, issuedBy]);

  const handleDownloadPng = async () => {
    const canvas = await renderPoster();
    const safeSlug = (subject || 'notice')
      .replace(/[^\w\u0980-\u09FF]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32);
    triggerImageDownload(
      canvas.toDataURL('image/png'),
      `Bondhon_2017_Notice_${safeSlug || 'official'}.png`
    );
    setFeedback({ type: 'success', text: 'Notice PNG downloaded.' });
  };

  const handleCopyText = async () => {
    const txt = `📢 ${badge}\n${config.clubName}\nস্মারক: ${refNo} | তারিখ: ${dateStr}\n\n📌 বিষয়: ${subject}\n\n${body}${
      highlight.trim() ? `\n\n⭐ ${highlight.trim()}` : ''
    }\n\nধন্যবাদান্তে,\n${issuedBy.trim() || 'পরিচালনা কমিটির পক্ষ থেকে'}\n${config.clubName}`;
    try {
      await navigator.clipboard.writeText(txt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback({ type: 'error', text: 'Could not copy automatically. Please copy manually.' });
    }
  };

  const handlePublish = async () => {
    if (!onPublishAnnouncement || publishing) return;
    if (!subject.trim() || !body.trim()) {
      setFeedback({ type: 'error', text: 'Please enter both Subject and Notice Body before publishing.' });
      return;
    }
    setPublishing(true);
    setFeedback(null);
    const res = await onPublishAnnouncement({
      title: subject.trim(),
      body: highlight.trim() ? `${body.trim()}\n\n${highlight.trim()}` : body.trim(),
      category,
    });
    setPublishing(false);
    if (res.success) {
      setFeedback({ type: 'success', text: 'Notice published live to the Member Portal noticeboard!' });
    } else {
      setFeedback({ type: 'error', text: res.error || 'Failed to publish notice.' });
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* LEFT: Realtime Editor Controls */}
      <section className="xl:col-span-6 surface-card rounded-2xl p-5 space-y-5">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#233452]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#1D4ED8]/20 border border-[#3B82F6]/35 text-[#60A5FA] flex items-center justify-center">
              <FileImage className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#F3F6FC]">
                Official Group Notice Builder
              </h2>
              <p className="text-[11px] text-[#9BB0CD]">
                Pick a ready template, edit subject &amp; body, download crisp PNG image
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-[#F0C56E] bg-[#D6AC62]/15 px-2 py-1 rounded-lg">
            <Sparkles className="w-3 h-3" /> REALTIME
          </span>
        </div>

        {/* Ready-made Templates */}
        <div className="space-y-2">
          <span className="text-[11px] font-semibold text-[#9BB0CD] block">
            Ready Format Templates (রেডি ফরম্যাট)
          </span>
          <div className="flex flex-wrap gap-2">
            {NOTICE_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyTemplate(tpl)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer border ${
                  activeTemplateId === tpl.id
                    ? 'bg-[#1D4ED8] text-white border-[#3B82F6]'
                    : 'bg-[#0B1221] text-slate-300 border-[#233452] hover:border-[#60A5FA]'
                }`}
              >
                {tpl.label}
              </button>
            ))}
          </div>
        </div>

        {/* Poster Theme Picker */}
        <div className="space-y-2">
          <span className="text-[11px] font-semibold text-[#9BB0CD] block">
            Poster Color Theme
          </span>
          <div className="flex flex-wrap gap-2">
            {POSTER_THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setThemeId(t.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer border transition-colors ${
                  themeId === t.id
                    ? 'bg-[#17243C] text-white border-[#D6AC62]'
                    : 'bg-[#0B1221] text-[#9BB0CD] border-[#233452] hover:border-[#60A5FA]'
                }`}
              >
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: t.bgEnd }}
                />
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Metadata Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#9BB0CD]">Badge Label</span>
            <input
              value={badge}
              onChange={(e) => setBadge(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-xs bg-[#0B1221] border border-[#233452] text-[#F3F6FC] focus:outline-hidden focus:border-[#3B82F6]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#9BB0CD]">Date (তারিখ)</span>
            <input
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-xs bg-[#0B1221] border border-[#233452] text-[#F3F6FC] focus:outline-hidden focus:border-[#3B82F6]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#9BB0CD]">Ref No. (স্মারক)</span>
            <input
              value={refNo}
              onChange={(e) => setRefNo(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-xs font-mono bg-[#0B1221] border border-[#233452] text-[#F3F6FC] focus:outline-hidden focus:border-[#3B82F6]"
            />
          </label>
        </div>

        {/* Subject & Body */}
        <label className="block space-y-1">
          <span className="text-[11px] font-semibold text-[#9BB0CD]">
            Notice Subject / Headline (বিষয়)
          </span>
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="নোটিশের বিষয় লিখুন..."
            className="w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold bg-[#0B1221] border border-[#233452] text-[#F3F6FC] focus:outline-hidden focus:border-[#3B82F6]"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-semibold text-[#9BB0CD]">
            Notice Body Message (বিস্তারিত বার্তা)
          </span>
          <textarea
            rows={6}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="বিস্তারিত নোটিশ লিখুন..."
            className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm leading-relaxed bg-[#0B1221] border border-[#233452] text-[#F3F6FC] focus:outline-hidden focus:border-[#3B82F6]"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-semibold text-[#9BB0CD]">
            Highlight Footer Strip (ঐচ্ছিক হাইলাইট)
          </span>
          <input
            value={highlight}
            onChange={(e) => setHighlight(e.target.value)}
            placeholder="যেমন: শেষ তারিখ / স্থান / সময়..."
            className="w-full px-3.5 py-2 rounded-xl text-xs bg-[#0B1221] border border-[#233452] text-[#F0C56E] focus:outline-hidden focus:border-[#D6AC62]"
          />
        </label>

        {/* Unified Committee Issuer */}
        <label className="block space-y-1">
          <span className="text-[11px] font-semibold text-[#9BB0CD]">
            Issued By (প্রচারকারী)
          </span>
          <input
            value={issuedBy}
            onChange={(e) => setIssuedBy(e.target.value)}
            placeholder="পরিচালনা কমিটির পক্ষ থেকে"
            className="w-full px-3.5 py-2 rounded-xl text-xs bg-[#0B1221] border border-[#233452] text-[#F3F6FC] focus:outline-hidden focus:border-[#D6AC62]"
          />
        </label>

        {feedback && (
          <div
            className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
              feedback.type === 'success'
                ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/30'
                : 'bg-rose-500/12 text-rose-300 border-rose-500/30'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#233452]">
          <button
            type="button"
            onClick={() => void handleDownloadPng()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] cursor-pointer transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Download Notice Image (PNG)</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyText()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-200 bg-[#17243C] hover:bg-[#1E314A] border border-[#233452] cursor-pointer transition-colors"
          >
            {copied ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copied!' : 'Copy Text'}</span>
          </button>

          {canEditAdmin && onPublishAnnouncement && (
            <button
              type="button"
              onClick={() => void handlePublish()}
              disabled={publishing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold text-[#0F1B33] bg-[#F0C56E] hover:bg-[#D6AC62] cursor-pointer disabled:opacity-60 transition-colors"
            >
              {publishing ? <Megaphone className="w-4 h-4 animate-pulse" /> : <Send className="w-4 h-4" />}
              <span>{publishing ? 'Publishing...' : 'Publish to Portal'}</span>
            </button>
          )}
        </div>
      </section>

      {/* RIGHT: Live High-DPI Poster Preview */}
      <section className="xl:col-span-6 surface-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#F3F6FC]">Live Poster Preview (PNG)</h3>
            <p className="text-[11px] text-[#9BB0CD]">
              Exact high-resolution image that will be downloaded
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleDownloadPng()}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#60A5FA] hover:underline cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> PNG
          </button>
        </div>

        <div className="rounded-2xl overflow-hidden border border-[#233452] bg-[#0B1221] p-2 sm:p-3">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Live Official Group Notice Poster Preview"
              className="w-full h-auto rounded-xl shadow-lg bg-white"
            />
          ) : (
            <div className="py-32 text-center text-xs text-[#9BB0CD]">Rendering notice poster...</div>
          )}
        </div>
      </section>
    </div>
  );
};
