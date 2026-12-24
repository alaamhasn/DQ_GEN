/**
 * DATA WORKSPACE DOCUMENTER - DOCUMENT PDF REPORT ENGINE
 * Extracted from app.js for modularity (100% Offline, jsPDF + AutoTable).
 * Extends window.DQD_App via Object.assign.
 */

(function () {
  'use strict';

  const PdfReportModule = {
    renderNotesHtmlToPdf(pdf, html, margin, startY, contentWidth, pageHeight, primaryRgb, borderSlate, cardBgSlate, bodySlate, mutedSlate) {
      let y = startY;
      if (!html) return y;

      const ensureSpace = (neededHeight) => {
        if (y + neededHeight > pageHeight - 35) {
          pdf.addPage();
          y = margin + 25;
        }
      };

      const container = document.createElement('div');
      container.innerHTML = html;

      const children = Array.from(container.children);
      if (children.length === 0 && container.textContent.trim()) {
        ensureSpace(20);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        pdf.setTextColor(bodySlate[0], bodySlate[1], bodySlate[2]);
        const lines = pdf.splitTextToSize(container.textContent.trim(), contentWidth);
        lines.forEach(line => {
          ensureSpace(12);
          pdf.text(line, margin, y);
          y += 11;
        });
        return y + 6;
      }

      for (const el of children) {
        const tag = el.tagName.toLowerCase();
        const text = (el.innerText || el.textContent || '').trim();
        if (!text && tag !== 'hr') continue;

        if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
          ensureSpace(25);
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(tag === 'h1' ? 10.5 : (tag === 'h2' ? 9.5 : 8.5));
          pdf.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
          const lines = pdf.splitTextToSize(text, contentWidth);
          lines.forEach(l => {
            ensureSpace(14);
            pdf.text(l, margin, y);
            y += tag === 'h1' ? 13 : 11;
          });
          y += 3;
        } else if (el.classList.contains('note-callout') || tag === 'blockquote') {
          const isWarning = el.classList.contains('note-callout-warning');
          const isDanger = el.classList.contains('note-callout-danger');
          const isSuccess = el.classList.contains('note-callout-success');

          const accentColor = isWarning ? [217, 119, 6] : (isDanger ? [220, 38, 38] : (isSuccess ? [16, 185, 129] : primaryRgb));
          const boxBg = isWarning ? [254, 243, 199] : (isDanger ? [254, 226, 226] : (isSuccess ? [209, 250, 229] : cardBgSlate));

          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7.5);
          const lines = pdf.splitTextToSize(text, contentWidth - 24);
          const boxH = Math.max(24, lines.length * 10 + 12);

          ensureSpace(boxH + 8);
          pdf.setFillColor(boxBg[0], boxBg[1], boxBg[2]);
          pdf.setDrawColor(borderSlate[0], borderSlate[1], borderSlate[2]);
          pdf.roundedRect(margin, y, contentWidth, boxH, 3, 3, 'FD');

          pdf.setFillColor(accentColor[0], accentColor[1], accentColor[2]);
          pdf.roundedRect(margin, y, 3, boxH, 1, 1, 'F');

          pdf.setTextColor(bodySlate[0], bodySlate[1], bodySlate[2]);
          let lineY = y + 10;
          lines.forEach(line => {
            pdf.text(line, margin + 10, lineY);
            lineY += 10;
          });
          y += boxH + 8;
        } else if (tag === 'ul' || tag === 'ol') {
          const items = Array.from(el.querySelectorAll('li'));
          items.forEach((li, idx) => {
            const liText = (li.innerText || li.textContent || '').trim();
            if (!liText) return;
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(7.5);
            pdf.setTextColor(bodySlate[0], bodySlate[1], bodySlate[2]);
            const bullet = tag === 'ol' ? `${idx + 1}. ` : '• ';
            const bulletW = pdf.getTextWidth(bullet);
            const lines = pdf.splitTextToSize(liText, contentWidth - bulletW - 12);

            ensureSpace(lines.length * 10 + 4);
            pdf.setFont('helvetica', 'bold');
            pdf.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
            pdf.text(bullet, margin + 6, y);
            pdf.setFont('helvetica', 'normal');
            pdf.setTextColor(bodySlate[0], bodySlate[1], bodySlate[2]);

            lines.forEach((l, lIdx) => {
              if (lIdx > 0) ensureSpace(10);
              pdf.text(l, margin + 6 + bulletW, y);
              y += 10;
            });
            y += 2;
          });
          y += 4;
        } else if (tag === 'table') {
          const rows = Array.from(el.querySelectorAll('tr'));
          if (rows.length > 0) {
            const rowData = rows.map(r => Array.from(r.querySelectorAll('th, td')).map(cell => (cell.innerText || cell.textContent || '').trim()));
            const colCount = Math.max(...rowData.map(r => r.length), 1);
            const colWidth = contentWidth / colCount;

            ensureSpace(rowData.length * 16 + 10);
            rowData.forEach((row, rIdx) => {
              const isHeader = rIdx === 0 && el.querySelector('th') !== null;
              const rowH = 15;
              ensureSpace(rowH + 2);

              if (isHeader) {
                pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
                pdf.rect(margin, y, contentWidth, rowH, 'F');
                pdf.setFont('helvetica', 'bold');
                pdf.setFontSize(7);
                pdf.setTextColor(255, 255, 255);
              } else {
                pdf.setFillColor(rIdx % 2 === 0 ? 255 : cardBgSlate[0], rIdx % 2 === 0 ? 255 : cardBgSlate[1], rIdx % 2 === 0 ? 255 : cardBgSlate[2]);
                pdf.rect(margin, y, contentWidth, rowH, 'F');
                pdf.setDrawColor(borderSlate[0], borderSlate[1], borderSlate[2]);
                pdf.setLineWidth(0.3);
                pdf.rect(margin, y, contentWidth, rowH, 'S');
                pdf.setFont('helvetica', 'normal');
                pdf.setFontSize(6.8);
                pdf.setTextColor(bodySlate[0], bodySlate[1], bodySlate[2]);
              }

              row.forEach((cellText, cIdx) => {
                const cellX = margin + (cIdx * colWidth) + 5;
                const truncated = pdf.splitTextToSize(cellText, colWidth - 8)[0] || '';
                pdf.text(truncated, cellX, y + 10);
              });
              y += rowH;
            });
            y += 8;
          }
        } else if (tag === 'pre') {
          pdf.setFont('courier', 'normal');
          pdf.setFontSize(6.8);
          const lines = pdf.splitTextToSize(text, contentWidth - 16);
          const blockH = lines.length * 9 + 10;
          ensureSpace(blockH + 6);

          pdf.setFillColor(cardBgSlate[0], cardBgSlate[1], cardBgSlate[2]);
          pdf.setDrawColor(borderSlate[0], borderSlate[1], borderSlate[2]);
          pdf.roundedRect(margin, y, contentWidth, blockH, 3, 3, 'FD');

          pdf.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
          let codeY = y + 9;
          lines.forEach(line => {
            pdf.text(line, margin + 8, codeY);
            codeY += 9;
          });
          y += blockH + 6;
        } else if (tag === 'hr') {
          ensureSpace(8);
          pdf.setDrawColor(borderSlate[0], borderSlate[1], borderSlate[2]);
          pdf.setLineWidth(0.5);
          pdf.line(margin, y + 3, margin + contentWidth, y + 3);
          y += 8;
        } else {
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7.5);
          pdf.setTextColor(bodySlate[0], bodySlate[1], bodySlate[2]);
          const lines = pdf.splitTextToSize(text, contentWidth);
          lines.forEach(line => {
            ensureSpace(11);
            pdf.text(line, margin, y);
            y += 10;
          });
          y += 4;
        }
      }

      return y;
    },

    // SLACK / TEAMS / EMAIL MARKDOWN EXPORTER

    generatePdfReport(doc, options = {}) {
      if (!window.jspdf || !window.jspdf.jsPDF) {
        if (typeof this.showToast === 'function') this.showToast('jsPDF library is not loaded', 'error');
        return;
      }

      if (doc && typeof this.ensureUnifiedDocStructure === 'function') {
        this.ensureUnifiedDocStructure(doc);
      }
      if (doc && typeof this.syncUnifiedBreakdownIntoDoc === 'function') {
        this.syncUnifiedBreakdownIntoDoc(doc);
      }

      // Pure Breakdown preset delegates to the clean 1-page-first Breakdown PDF renderer
      // while embedding the universal DQD_DOC_V2 payload for lossless re-import
      if (doc && doc.docMode === 'breakdown' && doc.breakdown && typeof this.exportBreakdownPdf === 'function' && !options._skipDelegate) {
        return this.exportBreakdownPdf(doc.breakdown, Object.assign({}, options, { unifiedDoc: doc }));
      }

      const hasMod = (k) => !doc || !Array.isArray(doc.enabledModules) || doc.enabledModules.includes(k);

      const { jsPDF } = window.jspdf;
      const pdfSettings = this.config.pdf || {};
      const docProfileKey = (doc && doc.teamProfile) || this.getActiveProfileKey() || 'data_quality';
      const profile = (this.config && this.config.teamProfiles && this.config.teamProfiles[docProfileKey]) || this.getActiveProfile();
      const branding = Object.assign({}, (profile && profile.branding) || {}, this.config.branding || {});

      const orientation = pdfSettings.orientation === 'landscape' ? 'landscape' : 'portrait';
      const pdf = new jsPDF({
        orientation,
        unit: 'pt',
        format: pdfSettings.paperSize || 'a4'
      });

      // Enable document title display in viewers
      if (typeof pdf.viewerPreferences === 'function') {
        try {
          pdf.viewerPreferences({ DisplayDocTitle: true });
        } catch (vpErr) {
          console.warn('Viewer preferences setup skipped:', vpErr);
        }
      }

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 40;
      const contentWidth = pageWidth - (margin * 2);

      let y = margin;

      // Color utilities & palettes
      const hexToRgb = (hex, fallback = [31, 78, 121]) => {
        if (!hex || typeof hex !== 'string') return fallback;
        hex = hex.replace('#', '');
        if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
        if (hex.length !== 6) return fallback;
        const num = parseInt(hex, 16);
        return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
      };

      const pdfBrand = typeof this.getPdfBrandingConfig === 'function' ? this.getPdfBrandingConfig() : {};
      const primaryRgb = hexToRgb(pdfBrand.accentColor || branding.primaryColor, [91, 92, 230]);
      const secondaryRgb = hexToRgb(pdfBrand.secondaryColor || branding.secondaryColor, [124, 111, 247]);
      const accentRgb = hexToRgb(branding.accentColor, [16, 185, 129]);
      const coverBgRgb = hexToRgb(pdfBrand.coverBgColor || '#FFFFFF', [255, 255, 255]);
      const coverTextRgb = hexToRgb(pdfBrand.coverTextColor || '#111827', [17, 24, 39]);
      const isDarkCover = (0.299 * coverBgRgb[0] + 0.587 * coverBgRgb[1] + 0.114 * coverBgRgb[2]) < 128;
      const coverFont = (['helvetica', 'times', 'courier'].includes(pdfBrand.fontFamily) ? pdfBrand.fontFamily : 'helvetica');
      const coverLayout = pdfBrand.coverLayout || 'executive';
      const coverBorder = pdfBrand.borderStyle || 'none';
      const coverEnabled = pdfBrand.coverEnabled !== false;
      const effectiveWm = typeof this.getEffectivePdfWatermark === 'function'
        ? this.getEffectivePdfWatermark(pdfBrand)
        : (pdfBrand.watermarkCustom || pdfBrand.watermark || '');
      const effectiveCoverDate = typeof this.getEffectivePdfCoverDate === 'function'
        ? this.getEffectivePdfCoverDate(pdfBrand, new Date(doc.updatedAt || doc.createdAt || Date.now()).toISOString().slice(0, 10))
        : new Date(doc.updatedAt || doc.createdAt || Date.now()).toISOString().slice(0, 10);
      const logoMaxH = pdfBrand.logoSize === 'lg' ? 40 : (pdfBrand.logoSize === 'sm' ? 20 : 28);
      const titleFontSize = pdfBrand.titleScale === 'xl' ? 25 : (pdfBrand.titleScale === 'large' ? 21 : 17);
      const deepNavyHeader = [47, 46, 97];
      const lavenderBg = isDarkCover ? [30, 41, 59] : [238, 240, 254];
      const lavenderSoft = isDarkCover ? [51, 65, 85] : [224, 227, 252];
      const darkSlate = [17, 24, 39];
      const bodySlate = [51, 65, 85];
      const mutedSlate = [100, 116, 139];
      const borderSlate = [229, 231, 235];
      const cardBgSlate = [248, 249, 253];
      const codeBgSlate = [30, 41, 59];
      const coverInk = isDarkCover ? coverTextRgb : darkSlate;
      const coverMuted = isDarkCover ? [148, 163, 184] : mutedSlate;
      const coverCardBg = isDarkCover ? [30, 41, 59] : cardBgSlate;
      const coverBorderColor = isDarkCover ? [51, 65, 85] : borderSlate;

      const measureLogoWidth = (logoData, maxH, maxW) => {
        if (!logoData || typeof logoData !== 'string' || !logoData.startsWith('data:image/')) return 20;
        try {
          const props = pdf.getImageProperties(logoData);
          if (props && props.width > 0 && props.height > 0) {
            return Math.min(maxW || 240, maxH * (props.width / props.height));
          }
        } catch (_) {}
        return maxH;
      };

      const drawCustomLogo = (logoData, lx, ly, maxH, maxW) => {
        if (!logoData || typeof logoData !== 'string' || !logoData.startsWith('data:image/')) return 0;
        try {
          const fmt = logoData.includes('image/jpeg') ? 'JPEG' : 'PNG';
          let props = null;
          try { props = pdf.getImageProperties(logoData); } catch (_) {}
          const aspect = (props && props.width > 0) ? (props.height / props.width) : 1;
          let h = maxH;
          let w = h / (aspect || 1);
          if (maxW && w > maxW) {
            w = maxW;
            h = w * aspect;
          }
          pdf.addImage(logoData, fmt, lx, ly + (maxH - h) / 2, w, h);
          return w;
        } catch (_) {
          return 0;
        }
      };

      const drawCoverBackgroundAndBorder = () => {
        if (!coverEnabled) return;
        // Solid background fill when non-white (dark-executive / tinted covers)
        if (coverBgRgb[0] !== 255 || coverBgRgb[1] !== 255 || coverBgRgb[2] !== 255) {
          pdf.setFillColor(coverBgRgb[0], coverBgRgb[1], coverBgRgb[2]);
          pdf.rect(0, 0, pageWidth, pageHeight, 'F');
        }
        // Optional full-bleed background image with opacity
        if (pdfBrand.coverBgImageDataUrl && typeof pdfBrand.coverBgImageDataUrl === 'string' && pdfBrand.coverBgImageDataUrl.startsWith('data:image/')) {
          try {
            const bgFmt = pdfBrand.coverBgImageDataUrl.includes('image/jpeg') ? 'JPEG' : 'PNG';
            const op = Math.max(0.04, Math.min(0.85, Number(pdfBrand.coverBgOpacity) || 0.16));
            pdf.saveGraphicsState();
            if (typeof pdf.GState === 'function' && typeof pdf.setGState === 'function') {
              pdf.setGState(new pdf.GState({ opacity: op }));
            }
            pdf.addImage(pdfBrand.coverBgImageDataUrl, bgFmt, 0, 0, pageWidth, pageHeight);
            pdf.restoreGraphicsState();
          } catch (_) {
            try { pdf.restoreGraphicsState(); } catch (__) {}
          }
        }
        // Decorative border / frame styles
        if (coverBorder === 'top-bar') {
          pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
          pdf.rect(0, 0, pageWidth, 8, 'F');
          pdf.setFillColor(secondaryRgb[0], secondaryRgb[1], secondaryRgb[2]);
          pdf.rect(pageWidth * 0.62, 0, pageWidth * 0.38, 8, 'F');
        } else if (coverBorder === 'left-bar') {
          pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
          pdf.rect(0, 0, 10, pageHeight, 'F');
        } else if (coverBorder === 'full-frame') {
          pdf.setDrawColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
          pdf.setLineWidth(2.2);
          pdf.roundedRect(14, 14, pageWidth - 28, pageHeight - 28, 6, 6, 'S');
        } else if (coverBorder === 'corner-accent') {
          pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
          pdf.triangle(pageWidth - 95, 0, pageWidth, 0, pageWidth, 95, 'F');
          pdf.setFillColor(secondaryRgb[0], secondaryRgb[1], secondaryRgb[2]);
          pdf.triangle(0, pageHeight - 95, 0, pageHeight, 95, pageHeight, 'F');
        } else if (coverLayout === 'minimal') {
          pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
          pdf.rect(0, 0, 10, pageHeight, 'F');
        }
      };

      // Vector mini-icons & pill helper (WinAnsi-safe)
      const drawBrandLogoBars = (bx, by) => {
        pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        pdf.roundedRect(bx, by + 10, 5.2, 13, 2, 2, 'F');
        pdf.setFillColor(secondaryRgb[0], secondaryRgb[1], secondaryRgb[2]);
        pdf.roundedRect(bx + 7.2, by + 2, 5.2, 21, 2, 2, 'F');
        pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        pdf.roundedRect(bx + 14.4, by + 6, 5.2, 17, 2, 2, 'F');
      };

      const drawDocMiniIcon = (ix, iy, sz, color) => {
        pdf.setDrawColor(color[0], color[1], color[2]);
        pdf.setLineWidth(1.1);
        const w = sz * 0.78;
        const ox = ix + (sz - w) / 2;
        pdf.roundedRect(ox, iy, w, sz, 1.5, 1.5, 'S');
        pdf.line(ox + w * 0.22, iy + sz * 0.34, ox + w * 0.78, iy + sz * 0.34);
        pdf.line(ox + w * 0.22, iy + sz * 0.56, ox + w * 0.78, iy + sz * 0.56);
        pdf.line(ox + w * 0.22, iy + sz * 0.76, ox + w * 0.56, iy + sz * 0.76);
      };

      const drawInfoMiniIcon = (ix, iy, r, color) => {
        pdf.setDrawColor(color[0], color[1], color[2]);
        pdf.setLineWidth(0.75);
        pdf.circle(ix, iy, r, 'S');
        pdf.setFillColor(color[0], color[1], color[2]);
        pdf.circle(ix, iy - r * 0.42, 0.55, 'F');
        pdf.line(ix, iy - r * 0.1, ix, iy + r * 0.5);
      };

      const drawPillBadge = (px, py, text, bgRgb, fgRgb, dotRgb, fontSize = 6.8) => {
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(fontSize);
        const tw = pdf.getTextWidth(text);
        const dotSpace = dotRgb ? 8.5 : 0;
        const padX = 7;
        const w = tw + dotSpace + padX * 2;
        const h = fontSize + 7.2;
        pdf.setFillColor(bgRgb[0], bgRgb[1], bgRgb[2]);
        pdf.roundedRect(px, py, w, h, h / 2, h / 2, 'F');
        if (dotRgb) {
          pdf.setFillColor(dotRgb[0], dotRgb[1], dotRgb[2]);
          pdf.circle(px + padX + 2, py + h / 2, 2, 'F');
        }
        pdf.setTextColor(fgRgb[0], fgRgb[1], fgRgb[2]);
        pdf.text(text, px + padX + dotSpace, py + h / 2 + fontSize * 0.34);
        return { width: w, height: h };
      };

      // Outline / Bookmark registration helper
      const hasOutline = Boolean(pdf.outline && typeof pdf.outline.add === 'function');
      const addBookmark = (title) => {
        if (hasOutline) {
          try {
            pdf.outline.add(null, title, { pageNumber: pdf.internal.getNumberOfPages() });
          } catch (e) {
            console.warn('PDF outline bookmark registration skipped:', e);
          }
        }
      };

      // Helper: Modern Section Header with Vertical Accent Bar & Divider
      const renderSectionHeader = (number, title, subtitle = '') => {
        // Generous breathing space and margin from preceding section
        if (y > margin + 35) {
          y += 24;
        }

        // Prevent orphan section headers at page bottom
        if (y > pageHeight - 135) {
          pdf.addPage();
          y = margin + 25;
        }
        addBookmark(`${number}. ${title}`);

        // Colored rounded vertical indicator pill
        pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        pdf.roundedRect(margin, y - 9, 3, 13.5, 1.5, 1.5, 'F');

        // Main Title (Title Case, matching HTML SaaS theme)
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10.8);
        pdf.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
        pdf.text(`${number}. ${title}`, margin + 9, y + 1.5);

        // Subtitle on right side
        if (subtitle) {
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7.3);
          pdf.setTextColor(mutedSlate[0], mutedSlate[1], mutedSlate[2]);
          const subW = pdf.getTextWidth(subtitle);
          pdf.text(subtitle, pageWidth - margin - subW, y + 1.5);
        }

        y += 8;

        // Subtle divider rule
        pdf.setDrawColor(borderSlate[0], borderSlate[1], borderSlate[2]);
        pdf.setLineWidth(0.55);
        pdf.line(margin, y, pageWidth - margin, y);
        y += 14;
      };

      // Embed universal lossless DQD_DOC_V2 payload in PDF metadata
      if (typeof pdf.setProperties === 'function' && typeof this.encodeUnifiedDocPdfPayload === 'function') {
        try {
          pdf.setProperties({
            title: (doc && doc.title) || 'Workspace Document',
            subject: this.encodeUnifiedDocPdfPayload(doc),
            author: (doc && doc.owner) || 'Data Workspace Documenter',
            keywords: 'DQD_UNIFIED_DOC_V2',
            creator: 'Data Workspace Documenter - Unified Studio'
          });
        } catch (metaErr) {}
      }

      // Resolve logo image (custom PDF Branding logo takes priority)
      let logoToDraw = null;
      if (pdfBrand.logoDataUrl && typeof pdfBrand.logoDataUrl === 'string' && pdfBrand.logoDataUrl.startsWith('data:image/')) {
        logoToDraw = pdfBrand.logoDataUrl;
      } else if (branding.logoDataUrl && typeof branding.logoDataUrl === 'string' && branding.logoDataUrl.startsWith('data:image/')) {
        logoToDraw = branding.logoDataUrl;
      } else if (branding.logoPath && typeof branding.logoPath === 'string' && branding.logoPath.startsWith('data:image/')) {
        logoToDraw = branding.logoPath;
      }

      if (!logoToDraw) {
        try {
          const logoEl = document.getElementById('sidebar-logo-img');
          if (logoEl && logoEl.src && logoEl.src.startsWith('data:image/')) {
            logoToDraw = logoEl.src;
          }
        } catch (e) {}
      }

      if (!logoToDraw) {
        try {
          const logoEl = document.getElementById('sidebar-logo-img');
          if (logoEl && logoEl.complete && logoEl.naturalWidth > 0) {
            const canvas = document.createElement('canvas');
            canvas.width = 96;
            canvas.height = 96;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(logoEl, 0, 0, 96, 96);
            const dataUrl = canvas.toDataURL('image/png');
            if (dataUrl && dataUrl.startsWith('data:image/png')) {
              logoToDraw = dataUrl;
            }
          }
        } catch (e) {}
      }

      if (!logoToDraw || !logoToDraw.startsWith('data:image/')) {
        logoToDraw = window.DQD_DEFAULT_LOGO_BASE64 || this.defaultLogoBase64;
      }

      // Apply full-bleed cover background, image overlay & decorative frame
      drawCoverBackgroundAndBorder();

      const hasCustomLogo = Boolean(pdfBrand.logoDataUrl && pdfBrand.logoDataUrl.startsWith('data:image/'));
      const section3Name = docProfileKey === 'data_analysis' ? 'Analytical SQL Workbench & Queries'
        : docProfileKey === 'data_engineering' ? 'Transformation & Ingestion SQL Workbench'
        : docProfileKey === 'data_modelling' ? 'DDL, Schema & Modeling SQL Workbench'
        : 'SQL Assertion Workbench & Query Suite';
      const docStatus = doc.status || 'Draft';
      const docPriority = doc.priority || 'Medium';
      const wsBrandName = pdfBrand.headerBrand || profile.name || 'Data Workspace Hub';
      const wsBrandSub = pdfBrand.headerSubtitle || profile.label || 'Analytics Command Center';
      const displayCoverTitle = pdfBrand.coverTitleOverride || doc.title || `${profile.name || 'Technical'} Specification`;
      const displayCoverSubtitle = pdfBrand.coverSubtitleOverride || '';
      const displayKicker = pdfBrand.coverKicker || '';
      const displayClassBadge = pdfBrand.classificationBadge || '';
      const displayPreparedFor = pdfBrand.preparedFor || '';
      const displayPreparedBy = pdfBrand.preparedByOverride || doc.owner || 'Unassigned';

      // Status & Priority Pill colors
      let statusBg = [224, 237, 255];
      let statusFg = [37, 99, 235];
      let statusDot = [59, 130, 246];
      if (docStatus === 'Approved' || docStatus === 'Final') {
        statusBg = [236, 253, 245]; statusFg = [4, 120, 87]; statusDot = [16, 185, 129];
      } else if (docStatus === 'In Review') {
        statusBg = [254, 243, 199]; statusFg = [180, 83, 9]; statusDot = [217, 119, 6];
      }
      let priorityBg = [238, 240, 254];
      let priorityFg = [91, 92, 230];
      let priorityDot = [91, 92, 230];
      if (docPriority === 'Critical') {
        priorityBg = [254, 226, 226]; priorityFg = [185, 28, 28]; priorityDot = [220, 38, 38];
      } else if (docPriority === 'High') {
        priorityBg = [255, 237, 213]; priorityFg = [194, 65, 12]; priorityDot = [234, 88, 12];
      }

      const src = doc.dataSource || {};
      const srcEntries = (Array.isArray(src.tableEntries) && src.tableEntries.length > 0)
        ? src.tableEntries
        : ((Array.isArray(src.tables) ? src.tables : []).map(t => ({ catalog: src.catalog || '', schema: src.schema || '', table: t })));
      const queries = (doc.sqlQueries && doc.sqlQueries.length > 0)
        ? doc.sqlQueries
        : (doc.sqlQuery ? [{ id: 'Q-1', title: 'Primary Query', dialect: doc.sqlDialect || 'SQL', query: doc.sqlQuery, notes: doc.sqlNotes || '' }] : []);
      const screenshotCount = (doc.screenshots || []).length;
      const approvalCount = (doc.approvals || []).length;

      // Active cover horizontal bounds (Split Hero shifts content to right of rail)
      const isSplitHero = coverEnabled && coverLayout === 'split-hero';
      const isBoldBanner = coverEnabled && coverLayout === 'bold-banner';
      const railW = 162;
      const cLeft = isSplitHero ? (railW + 22) : margin;
      const cWidth = isSplitHero ? (pageWidth - cLeft - margin) : contentWidth;

      if (!coverEnabled) {
        // Cover disabled: compact slim top header strip and flow straight to Section 1
        if (hasCustomLogo) {
          drawCustomLogo(pdfBrand.logoDataUrl, margin, 18, 22, 60);
        } else {
          drawBrandLogoBars(margin, 16);
        }
        pdf.setFont(coverFont, 'bold');
        pdf.setFontSize(12);
        pdf.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
        pdf.text(pdf.splitTextToSize(displayCoverTitle, contentWidth - 110)[0] || displayCoverTitle, margin + 28, 32);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7);
        pdf.setTextColor(mutedSlate[0], mutedSlate[1], mutedSlate[2]);
        pdf.text(`${wsBrandName}  |  ID: ${doc.id || 'DOC'}  |  v${doc.version || '1.0'}`, margin + 28, 43);
        pdf.setDrawColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        pdf.setLineWidth(1.5);
        pdf.line(margin, 52, pageWidth - margin, 52);
        y = 66;
      } else if (coverLayout === 'centered-minimal') {
        // Centered Clean cover: ONLY Logo + Header/Title + Accent Rule + Description centered on Page 1
        addBookmark('Cover Page');
        const cLogoH = pdfBrand.logoSize === 'lg' ? 64 : (pdfBrand.logoSize === 'sm' ? 34 : 48);
        const cTitleSize = Math.max(22, titleFontSize + 3);
        const cTitleMaxW = contentWidth * 0.84;
        const cDescText = displayCoverSubtitle || doc.executiveSummary || doc.businessObjective || '';
        const cDescMaxW = contentWidth * 0.76;

        pdf.setFont(coverFont, 'bold');
        pdf.setFontSize(cTitleSize);
        const cTitleLines = pdf.splitTextToSize(displayCoverTitle, cTitleMaxW).slice(0, 3);
        const cTitleLineH = cTitleSize + 5;
        const cTitleBlockH = cTitleLines.length * cTitleLineH;

        pdf.setFont(coverFont, 'normal');
        pdf.setFontSize(10.5);
        const cDescLines = cDescText ? pdf.splitTextToSize(cDescText, cDescMaxW).slice(0, 6) : [];
        const cDescLineH = 15;
        const cDescBlockH = cDescLines.length > 0 ? (18 + cDescLines.length * cDescLineH) : 0;

        const gapLogoTitle = 22;
        const gapTitleRule = 16;
        const ruleH = 3;
        // 1. Logo (respects logoPosition on Centered Clean cover!)
        const cLogoPos = pdfBrand.logoPosition || 'hero';
        const cLogoW = hasCustomLogo ? measureLogoWidth(pdfBrand.logoDataUrl, cLogoH, 240) : 20;
        const cTopLogoH = pdfBrand.logoSize === 'lg' ? 42 : (pdfBrand.logoSize === 'sm' ? 22 : 30);
        const cTopLogoW = hasCustomLogo ? measureLogoWidth(pdfBrand.logoDataUrl, cTopLogoH, 160) : 20;
        const totalBlockH = (cLogoPos === 'hero' ? (cLogoH + gapLogoTitle) : 0) + cTitleBlockH + gapTitleRule + ruleH + cDescBlockH;
        let cy = Math.max(margin + (cLogoPos === 'hero' ? 24 : cTopLogoH + 34), (pageHeight - totalBlockH) / 2);

        if (cLogoPos !== 'hero') {
          const tx = cLogoPos === 'top-right'
            ? (pageWidth - margin - cTopLogoW)
            : (cLogoPos === 'top-center' ? (pageWidth - cTopLogoW) / 2 : margin);
          if (hasCustomLogo) {
            drawCustomLogo(pdfBrand.logoDataUrl, tx, margin, cTopLogoH, 160);
          } else {
            drawBrandLogoBars(tx, margin);
          }
        } else {
          if (hasCustomLogo) {
            drawCustomLogo(pdfBrand.logoDataUrl, (pageWidth - cLogoW) / 2, cy, cLogoH, 240);
          } else {
            drawBrandLogoBars(pageWidth / 2 - 10, cy + Math.max(0, (cLogoH - 24) / 2));
          }
          cy += cLogoH + gapLogoTitle;
        }

        // 2. Centered Header / Title
        pdf.setFont(coverFont, 'bold');
        pdf.setFontSize(cTitleSize);
        pdf.setTextColor(coverInk[0], coverInk[1], coverInk[2]);
        cTitleLines.forEach((line, li) => {
          pdf.text(line, pageWidth / 2, cy + Math.round(cTitleSize * 0.85) + li * cTitleLineH, { align: 'center' });
        });
        cy += cTitleBlockH + gapTitleRule;

        // 3. Centered Accent Divider
        pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        pdf.roundedRect((pageWidth - 64) / 2, cy, 64, ruleH, 1.5, 1.5, 'F');
        cy += ruleH;

        // 4. Centered Description
        if (cDescLines.length > 0) {
          cy += 18;
          pdf.setFont(coverFont, 'normal');
          pdf.setFontSize(10.5);
          const descRgb = isDarkCover ? [203, 213, 225] : mutedSlate;
          pdf.setTextColor(descRgb[0], descRgb[1], descRgb[2]);
          cDescLines.forEach((line, di) => {
            pdf.text(line, pageWidth / 2, cy + 10 + di * cDescLineH, { align: 'center' });
          });
        }

        if (pdfBrand.pageBreakAfterCover === false) {
          y = Math.min(pageHeight - margin - 40, cy + 40);
        } else {
          pdf.addPage();
          y = margin + 25;
        }
      } else {
        // Draw Split Hero left vertical brand rail
        if (isSplitHero) {
          pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
          pdf.rect(0, 0, railW, pageHeight, 'F');
          pdf.setFillColor(secondaryRgb[0], secondaryRgb[1], secondaryRgb[2]);
          pdf.rect(railW - 5, 0, 5, pageHeight, 'F');

          let ry = 44;
          const sLogoPos = pdfBrand.logoPosition || 'top-left';
          if (sLogoPos === 'top-left' || sLogoPos === 'top-center') {
            const rlH = Math.min(44, logoMaxH + 8);
            const rlW = hasCustomLogo ? measureLogoWidth(pdfBrand.logoDataUrl, rlH, railW - 44) : 24;
            const rlx = sLogoPos === 'top-center' ? (railW - rlW) / 2 : 22;
            if (hasCustomLogo) {
              drawCustomLogo(pdfBrand.logoDataUrl, rlx, ry, rlH, railW - 44);
              ry += rlH + 16;
            } else {
              pdf.setFillColor(255, 255, 255);
              pdf.roundedRect(rlx, ry + 8, 6, 16, 2, 2, 'F');
              pdf.roundedRect(rlx + 9, ry, 6, 24, 2, 2, 'F');
              pdf.roundedRect(rlx + 18, ry + 5, 6, 19, 2, 2, 'F');
              ry += 40;
            }
          } else if (sLogoPos === 'top-right') {
            const trH = Math.min(34, logoMaxH);
            const trW = hasCustomLogo ? measureLogoWidth(pdfBrand.logoDataUrl, trH, 110) : 20;
            if (hasCustomLogo) {
              drawCustomLogo(pdfBrand.logoDataUrl, pageWidth - margin - trW, 24, trH, 110);
            } else {
              drawBrandLogoBars(pageWidth - margin - 20, 24);
            }
          }
          pdf.setFont(coverFont, 'bold');
          pdf.setFontSize(13);
          pdf.setTextColor(255, 255, 255);
          const rBrandLines = pdf.splitTextToSize(wsBrandName, railW - 44);
          pdf.text(rBrandLines.slice(0, 3), 22, ry);
          ry += rBrandLines.slice(0, 3).length * 16;
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(8);
          pdf.setTextColor(226, 232, 240);
          const rSubLines = pdf.splitTextToSize(wsBrandSub, railW - 44);
          pdf.text(rSubLines.slice(0, 2), 22, ry);
          ry += rSubLines.slice(0, 2).length * 12 + 12;

          if (displayClassBadge) {
            drawPillBadge(22, ry, displayClassBadge.toUpperCase(), [255, 255, 255], primaryRgb, null, 6.8);
            ry += 28;
          }

          // Rail footer metadata
          let rmy = pageHeight - 130;
          pdf.setDrawColor(255, 255, 255);
          pdf.setLineWidth(0.5);
          pdf.line(22, rmy - 12, railW - 22, rmy - 12);
          if (displayPreparedFor) {
            pdf.setFont('helvetica', 'bold'); pdf.setFontSize(6.5); pdf.setTextColor(226, 232, 240);
            pdf.text('PREPARED FOR', 22, rmy);
            pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); pdf.setTextColor(255, 255, 255);
            const pf = pdf.splitTextToSize(displayPreparedFor, railW - 44).slice(0, 2);
            pdf.text(pf, 22, rmy + 11);
            rmy += 11 + pf.length * 10 + 6;
          }
          pdf.setFont('helvetica', 'bold'); pdf.setFontSize(6.5); pdf.setTextColor(226, 232, 240);
          pdf.text('PREPARED BY', 22, rmy);
          pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); pdf.setTextColor(255, 255, 255);
          pdf.text(pdf.splitTextToSize(displayPreparedBy, railW - 44).slice(0, 1), 22, rmy + 11);
          rmy += 28;
          if (effectiveCoverDate) {
            pdf.setFont('helvetica', 'bold'); pdf.setFontSize(6.5); pdf.setTextColor(226, 232, 240);
            pdf.text('DATE', 22, rmy);
            pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); pdf.setTextColor(255, 255, 255);
            pdf.text(effectiveCoverDate, 22, rmy + 11);
          }
        }

        // Bold Banner top background
        const bannerBottomY = isBoldBanner ? (176 + (displayCoverSubtitle ? 18 : 0) + (titleFontSize > 19 ? 14 : 0)) : 0;
        if (isBoldBanner) {
          pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
          pdf.rect(0, 0, pageWidth, bannerBottomY, 'F');
          pdf.setFillColor(secondaryRgb[0], secondaryRgb[1], secondaryRgb[2]);
          pdf.rect(0, bannerBottomY - 5, pageWidth, 5, 'F');
        }

        // Top Brand Header Bar (toggleable, skipped for split-hero since brand is in rail)
        if (!isSplitHero && pdfBrand.showTopHeaderBar !== false) {
          const logoPos = pdfBrand.logoPosition || 'top-left';
          const hdrTextRgb = isBoldBanner ? [255, 255, 255] : coverInk;
          const hdrMutedRgb = isBoldBanner ? [226, 232, 240] : coverMuted;

          if (logoPos === 'top-center') {
            if (hasCustomLogo) {
              const lw = measureLogoWidth(pdfBrand.logoDataUrl, logoMaxH, 120);
              drawCustomLogo(pdfBrand.logoDataUrl, (pageWidth - lw) / 2, 12, logoMaxH, 120);
            } else {
              drawBrandLogoBars(pageWidth / 2 - 10, 14);
            }
            pdf.setFont(coverFont, 'bold');
            pdf.setFontSize(10);
            pdf.setTextColor(hdrTextRgb[0], hdrTextRgb[1], hdrTextRgb[2]);
            pdf.text(wsBrandName, pageWidth / 2, 18 + logoMaxH + 10, { align: 'center' });
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(6.8);
            pdf.setTextColor(hdrMutedRgb[0], hdrMutedRgb[1], hdrMutedRgb[2]);
            pdf.text(wsBrandSub, pageWidth / 2, 18 + logoMaxH + 19, { align: 'center' });
            y = 18 + logoMaxH + 28;
          } else {
            let brandX = margin;
            if (logoPos === 'top-left') {
              if (hasCustomLogo) {
                const lw = drawCustomLogo(pdfBrand.logoDataUrl, margin, 16, logoMaxH, 88);
                brandX = margin + Math.max(24, lw + 8);
              } else {
                drawBrandLogoBars(margin, 20);
                brandX = margin + 26;
              }
            }
            pdf.setFont(coverFont, 'bold');
            pdf.setFontSize(10);
            pdf.setTextColor(hdrTextRgb[0], hdrTextRgb[1], hdrTextRgb[2]);
            pdf.text(pdf.splitTextToSize(wsBrandName, 140)[0] || wsBrandName, brandX, 30.5);
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(6.8);
            pdf.setTextColor(hdrMutedRgb[0], hdrMutedRgb[1], hdrMutedRgb[2]);
            pdf.text(pdf.splitTextToSize(wsBrandSub, 140)[0] || wsBrandSub, brandX, 40);

            // Right side: Classification badge or version pill (and logo if top-right)
            let rightEdge = pageWidth - margin;
            if (logoPos === 'top-right') {
              if (hasCustomLogo) {
                const lw = measureLogoWidth(pdfBrand.logoDataUrl, logoMaxH, 88);
                drawCustomLogo(pdfBrand.logoDataUrl, rightEdge - lw, 16, logoMaxH, 88);
                rightEdge -= (lw + 10);
              } else {
                drawBrandLogoBars(rightEdge - 22, 20);
                rightEdge -= 30;
              }
            }
            if (displayClassBadge) {
              pdf.setFont('helvetica', 'bold');
              pdf.setFontSize(6.8);
              const cbW = pdf.getTextWidth(displayClassBadge.toUpperCase()) + 16;
              drawPillBadge(rightEdge - cbW, 25, displayClassBadge.toUpperCase(), isBoldBanner ? [255, 255, 255] : primaryRgb, isBoldBanner ? primaryRgb : [255, 255, 255], null, 6.8);
            } else {
              const topBadgeStr = `v${doc.version || '1.0'}  |  ${docStatus}`;
              pdf.setFont('helvetica', 'bold');
              pdf.setFontSize(7.1);
              const topBadgeW = pdf.getTextWidth(topBadgeStr) + 22.5;
              const topBadgeCol = (docStatus === 'Approved' || docStatus === 'Final')
                ? { bg: [236, 253, 245], fg: [4, 120, 87], dot: [16, 185, 129] }
                : (docStatus === 'In Review' ? { bg: [254, 243, 199], fg: [180, 83, 9], dot: [217, 119, 6] } : { bg: [224, 237, 255], fg: [37, 99, 235], dot: [59, 130, 246] });
              drawPillBadge(rightEdge - topBadgeW, 25, topBadgeStr, topBadgeCol.bg, topBadgeCol.fg, topBadgeCol.dot, 7.1);
            }
            y = Math.max(54, 18 + (logoPos === 'top-left' || logoPos === 'top-right' ? logoMaxH : 28) + 8);
          }
          pdf.setDrawColor(isBoldBanner ? 255 : coverBorderColor[0], isBoldBanner ? 255 : coverBorderColor[1], isBoldBanner ? 255 : coverBorderColor[2]);
          pdf.setLineWidth(0.6);
          pdf.line(margin, y, pageWidth - margin, y);
          y += 16;
        } else {
          y = isSplitHero ? 56 : 36;
        }

        // Hero Title Row
        const isCenter = pdfBrand.titleAlign === 'center';
        const showIcon = pdfBrand.showHeroIcon !== false && !isBoldBanner && !isCenter && pdfBrand.logoPosition !== 'hero';
        const heroTileS = 38;
        const heroTextX = isCenter ? (cLeft + cWidth / 2) : (showIcon ? (cLeft + heroTileS + 12) : cLeft);
        const titleMaxWidth = showIcon ? (cWidth - heroTileS - 16) : cWidth;

        if (pdfBrand.logoPosition === 'hero' && hasCustomLogo && !isSplitHero) {
          const lx = isCenter ? (cLeft + cWidth / 2 - 40) : cLeft;
          drawCustomLogo(pdfBrand.logoDataUrl, lx, y, logoMaxH, 110);
          y += logoMaxH + 10;
        }

        if (showIcon) {
          pdf.setFillColor(lavenderBg[0], lavenderBg[1], lavenderBg[2]);
          pdf.roundedRect(cLeft, y, heroTileS, heroTileS, 8, 8, 'F');
          drawDocMiniIcon(cLeft + 10, y + 9, 20, primaryRgb);
        }

        let curTitleY = y;
        if (displayKicker) {
          pdf.setFont(coverFont, 'bold');
          pdf.setFontSize(8);
          const kickerRgb = isBoldBanner ? [226, 232, 240] : primaryRgb;
          pdf.setTextColor(kickerRgb[0], kickerRgb[1], kickerRgb[2]);
          pdf.text(displayKicker.toUpperCase(), heroTextX, curTitleY + 9, isCenter ? { align: 'center' } : undefined);
          curTitleY += 14;
        }

        pdf.setFont(coverFont, 'bold');
        pdf.setFontSize(titleFontSize);
        const titleRgb = isBoldBanner ? [255, 255, 255] : coverInk;
        pdf.setTextColor(titleRgb[0], titleRgb[1], titleRgb[2]);
        const splitTitle = pdf.splitTextToSize(displayCoverTitle, titleMaxWidth);
        const titleSlice = splitTitle.slice(0, 2);
        titleSlice.forEach((line, li) => {
          pdf.text(line, heroTextX, curTitleY + Math.round(titleFontSize * 0.85) + (li * (titleFontSize + 3)), isCenter ? { align: 'center' } : undefined);
        });
        curTitleY += (titleSlice.length * (titleFontSize + 3)) + 4;

        if (displayCoverSubtitle) {
          pdf.setFont(coverFont, 'normal');
          pdf.setFontSize(9.5);
          const subRgb = isBoldBanner ? [226, 232, 240] : coverMuted;
          pdf.setTextColor(subRgb[0], subRgb[1], subRgb[2]);
          const subLines = pdf.splitTextToSize(displayCoverSubtitle, titleMaxWidth).slice(0, 2);
          subLines.forEach((sl, si) => {
            pdf.text(sl, heroTextX, curTitleY + 9 + (si * 12), isCenter ? { align: 'center' } : undefined);
          });
          curTitleY += subLines.length * 12 + 4;
        }

        if (pdfBrand.showStatusPills !== false) {
          const metaRowY = curTitleY + 2;
          let hmx = isCenter ? Math.max(cLeft, cLeft + cWidth / 2 - 110) : heroTextX;
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7.2);
          const idCol = isBoldBanner ? [226, 232, 240] : coverMuted;
          pdf.setTextColor(idCol[0], idCol[1], idCol[2]);
          const docIdTxt = `ID: ${doc.id || 'DOC'}`;
          pdf.text(docIdTxt, hmx, metaRowY + 9);
          hmx += pdf.getTextWidth(docIdTxt) + 9;
          const stDrawn = drawPillBadge(hmx, metaRowY, `Status: ${docStatus}`, statusBg, statusFg, statusDot, 6.6);
          hmx += stDrawn.width + 6;
          const prDrawn = drawPillBadge(hmx, metaRowY, `Priority: ${docPriority}`, priorityBg, priorityFg, priorityDot, 6.6);
          hmx += prDrawn.width + 9;
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7.1);
          pdf.setTextColor(idCol[0], idCol[1], idCol[2]);
          if (effectiveCoverDate && hmx + 56 < cLeft + cWidth) {
            pdf.text(`v${doc.version || '1.0'}  |  ${effectiveCoverDate}`, hmx, metaRowY + 9);
          }
          curTitleY = metaRowY + 18;
        }

        if (!isSplitHero && (displayPreparedFor || pdfBrand.preparedByOverride)) {
          const prepBits = [];
          if (displayPreparedFor) prepBits.push(`Prepared for: ${displayPreparedFor}`);
          if (pdfBrand.preparedByOverride) prepBits.push(`Prepared by: ${pdfBrand.preparedByOverride}`);
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7.6);
          const pCol = isBoldBanner ? [226, 232, 240] : coverMuted;
          pdf.setTextColor(pCol[0], pCol[1], pCol[2]);
          pdf.text(prepBits.join('   |   '), heroTextX, curTitleY + 6, isCenter ? { align: 'center' } : undefined);
          curTitleY += 14;
        }

        y = isBoldBanner ? (bannerBottomY + 16) : (Math.max(y + (showIcon ? heroTileS : 0), curTitleY) + 14);

        // SECTION 0: EXECUTIVE COVER PAGE & SPECIFICATION BRIEFING
        addBookmark('Executive Briefing & Overview');

        // 1. Executive Summary & Objective Banner (toggleable)
        if (pdfBrand.showSummaryCard !== false) {
          const summaryText = doc.executiveSummary || 'Enterprise specification establishing automated data quality verification criteria, SLAs, and governance controls.';
          const splitSummary = pdf.splitTextToSize(summaryText, cWidth - 48);
          const summaryLineCount = Math.min(splitSummary.length, 3);
          const summaryCardH = 42 + (summaryLineCount * 11.5) + (doc.businessObjective ? 14 : 0);

          pdf.setFillColor(lavenderBg[0], lavenderBg[1], lavenderBg[2]);
          pdf.roundedRect(cLeft, y, cWidth, summaryCardH, 8, 8, 'F');
          pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
          pdf.roundedRect(cLeft + 10, y + 12, 3, summaryCardH - 24, 1.5, 1.5, 'F');

          pdf.setFont(coverFont, 'bold');
          pdf.setFontSize(7.5);
          pdf.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
          pdf.text('Executive Briefing & Business Context', cLeft + 20, y + 16);

          pdf.setFont(coverFont, 'normal');
          pdf.setFontSize(8.3);
          const sumInk = isDarkCover ? [226, 232, 240] : bodySlate;
          pdf.setTextColor(sumInk[0], sumInk[1], sumInk[2]);
          for (let sIdx = 0; sIdx < summaryLineCount; sIdx++) {
            pdf.text(splitSummary[sIdx] || '', cLeft + 20, y + 29 + (sIdx * 11.5));
          }

          let curSummaryY = y + 29 + (summaryLineCount * 11.5);
          if (doc.businessObjective) {
            pdf.setFont(coverFont, 'bold');
            pdf.setFontSize(7.5);
            pdf.setTextColor(coverInk[0], coverInk[1], coverInk[2]);
            pdf.text('Strategic Goal: ', cLeft + 20, curSummaryY + 4);
            pdf.setFont(coverFont, 'normal');
            pdf.setTextColor(sumInk[0], sumInk[1], sumInk[2]);
            const objSnippet = pdf.splitTextToSize(doc.businessObjective, cWidth - 102)[0] || '';
            pdf.text(objSnippet, cLeft + 78, curSummaryY + 4);
          }

          y += summaryCardH + 14;
        }

        // 2. Executive KPI Dashboard Strip (toggleable)
        if (pdfBrand.showKpiStrip !== false) {
          const cardGap = 9;
          const numCards = 4;
          const cardW = (cWidth - ((numCards - 1) * cardGap)) / numCards;
          const cardH = 48;

          const kpiCards = [
            { title: 'Document Status', val: docStatus, sub: `${docPriority} Priority`, tileBg: [220, 252, 231], accent: [16, 185, 129] },
            { title: 'Data Sources', val: `${srcEntries.length} Table${srcEntries.length === 1 ? '' : 's'}`, sub: doc.businessDomain || 'Target Lineage', tileBg: [238, 240, 254], accent: primaryRgb },
            { title: 'SQL Workbench', val: `${queries.length} ${queries.length === 1 ? 'Query' : 'Queries'}`, sub: doc.sqlDialect || 'SQL', tileBg: [224, 242, 254], accent: [14, 165, 233] },
            { title: 'Evidence & Sign-Off', val: `${screenshotCount} Captures`, sub: `${approvalCount} Approval${approvalCount === 1 ? '' : 's'}`, tileBg: [254, 243, 199], accent: [217, 119, 6] }
          ];

          kpiCards.forEach((c, idx) => {
            const cx = cLeft + (idx * (cardW + cardGap));
            pdf.setFillColor(isDarkCover ? 30 : 255, isDarkCover ? 41 : 255, isDarkCover ? 59 : 255);
            pdf.setDrawColor(coverBorderColor[0], coverBorderColor[1], coverBorderColor[2]);
            pdf.setLineWidth(0.75);
            pdf.roundedRect(cx, y, cardW, cardH, 8, 8, 'FD');

            pdf.setFillColor(c.tileBg[0], c.tileBg[1], c.tileBg[2]);
            pdf.roundedRect(cx + 7, y + 11, 20, 20, 5, 5, 'F');
            pdf.setFillColor(c.accent[0], c.accent[1], c.accent[2]);
            pdf.circle(cx + 17, y + 21, 4.2, 'F');

            const tx = cx + 32;
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(6.2);
            pdf.setTextColor(coverMuted[0], coverMuted[1], coverMuted[2]);
            pdf.text(pdf.splitTextToSize(c.title, cardW - 36)[0] || c.title, tx, y + 15);

            pdf.setFont(coverFont, 'bold');
            pdf.setFontSize(Math.min(10.5, cardW < 95 ? 8.8 : 10.5));
            pdf.setTextColor(coverInk[0], coverInk[1], coverInk[2]);
            pdf.text(pdf.splitTextToSize(c.val, cardW - 36)[0] || '', tx, y + 28.5);

            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(5.8);
            pdf.setTextColor(coverMuted[0], coverMuted[1], coverMuted[2]);
            pdf.text(pdf.splitTextToSize(c.sub, cardW - 36)[0] || '', tx, y + 39);
          });

          y += cardH + 16;
        }

        // 3. Specification Governance & Lineage Control Matrix (toggleable)
        if (pdfBrand.showMetadataMatrix !== false) {
          const srcPaths = srcEntries
            .map(e => [e.catalog, e.schema, e.table].map(v => String(v || '').trim()).filter(Boolean).join('.'))
            .filter(Boolean);
          const coverLineage = srcPaths.length === 1
            ? srcPaths[0]
            : (srcPaths.length > 1 ? `${srcPaths.length} tables (${srcPaths[0]}, ...)` : 'N/A');
          const metadataMatrix = [
            ['Specification ID', `${doc.id} (v${doc.version || '1.0'})`, 'Target Business Domain', doc.businessDomain || 'Core Enterprise'],
            ['Validation Type', doc.validationType || 'Model Validation', 'Execution Frequency / SLA', doc.executionFrequency || 'Daily at 02:00 UTC'],
            ['Responsible Squad', doc.team || 'General Governance', 'Primary Data Owner', src.dataOwner || displayPreparedBy],
            ['Target Lineage', coverLineage, 'Assigned Reviewer', doc.reviewer || 'Lead Data Engineer'],
            ['Authors / Assignees', (doc.usernames && doc.usernames.length > 0) ? doc.usernames.join(', ') : displayPreparedBy, 'Last Certified Date', effectiveCoverDate || new Date(doc.updatedAt || doc.createdAt || Date.now()).toLocaleDateString()]
          ];

          pdf.autoTable({
            startY: y,
            head: [['Governance Control', 'Value', 'Enterprise Field', 'Authority']],
            body: metadataMatrix,
            theme: 'plain',
            tableLineColor: coverBorderColor,
            tableLineWidth: 0.6,
            headStyles: { fillColor: lavenderBg, textColor: coverInk, fontSize: 7.2, fontStyle: 'bold', cellPadding: 4.5, lineWidth: { bottom: 0.6 }, lineColor: coverBorderColor },
            styles: { fontSize: 7.1, cellPadding: 4, fillColor: isDarkCover ? [15, 23, 42] : [255, 255, 255], textColor: isDarkCover ? [226, 232, 240] : bodySlate, lineColor: coverBorderColor, lineWidth: { bottom: 0.5 } },
            alternateRowStyles: { fillColor: coverCardBg },
            columnStyles: {
              0: { cellWidth: isSplitHero ? 82 : 120, fontStyle: 'bold', textColor: coverInk },
              1: { cellWidth: isSplitHero ? 98 : 135 },
              2: { cellWidth: isSplitHero ? 82 : 120, fontStyle: 'bold', textColor: coverInk }
            },
            margin: { left: cLeft, right: margin }
          });

          y = pdf.lastAutoTable.finalY + 14;
        }

        // 4. Specification Section Architecture / TOC Card (toggleable)
        if (pdfBrand.showTocCard !== false) {
          const tocCardH = 68;
          pdf.setFillColor(coverCardBg[0], coverCardBg[1], coverCardBg[2]);
          pdf.setDrawColor(coverBorderColor[0], coverBorderColor[1], coverBorderColor[2]);
          pdf.setLineWidth(0.75);
          pdf.roundedRect(cLeft, y, cWidth, tocCardH, 8, 8, 'FD');

          pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
          pdf.roundedRect(cLeft + 10, y + 10, 3, tocCardH - 20, 1.5, 1.5, 'F');

          pdf.setFont(coverFont, 'bold');
          pdf.setFontSize(7.5);
          pdf.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
          pdf.text('Specification Directory & Section Architecture', cLeft + 20, y + 14);

          const tocLeftCol = [
            '1. Target Table Paths & Data Source Specification',
            `2. ${section3Name}`
          ];
          const tocRightCol = [
            '3. Governance, Revision History & Sign-Off Approvals'
          ];
          if (this.htmlToPlainText(doc.notes)) {
            tocRightCol.push('4. Notes & Technical Annotations');
          }

          pdf.setFont(coverFont, 'normal');
          pdf.setFontSize(7);
          pdf.setTextColor(coverInk[0], coverInk[1], coverInk[2]);

          const halfW = (cWidth - 32) / 2;
          tocLeftCol.forEach((item, tIdx) => {
            const line = pdf.splitTextToSize(item, halfW - 10)[0] || item;
            pdf.text(line, cLeft + 20, y + 29 + (tIdx * 13));
          });
          tocRightCol.forEach((item, tIdx) => {
            const line = pdf.splitTextToSize(item, halfW - 10)[0] || item;
            pdf.text(line, cLeft + 20 + halfW + 6, y + 29 + (tIdx * 13));
          });
          y += tocCardH;
        }

        // Advance to technical sections
        if (coverLayout === 'compact' || pdfBrand.pageBreakAfterCover === false) {
          y += 22;
        } else {
          pdf.addPage();
          y = margin + 25;
        }
      }

      // Dynamic Aspect Ratio Screenshot Embedder Helper
      const embedScreenshot = (ss, titlePrefix = '') => {
        if (!ss || !ss.dataUrl) return;
        try {
          let imgProps = null;
          try {
            imgProps = pdf.getImageProperties(ss.dataUrl);
          } catch (pErr) {
            imgProps = { width: 800, height: 450 };
          }

          const origW = imgProps.width || 800;
          const origH = imgProps.height || 450;
          const aspect = origH / origW;

          let renderW = contentWidth - 16;
          let renderH = renderW * aspect;
          const maxImgHeight = 220;
          if (renderH > maxImgHeight) {
            renderH = maxImgHeight;
            renderW = renderH / aspect;
          }

          const cardFrameW = renderW + 16;
          const cardFrameH = renderH + 32;
          const renderX = margin + ((contentWidth - cardFrameW) / 2);

          if (y + cardFrameH + 20 > pageHeight - 35) {
            pdf.addPage();
            y = margin + 25;
          }

          // Visual card container frame
          pdf.setFillColor(cardBgSlate[0], cardBgSlate[1], cardBgSlate[2]);
          pdf.setDrawColor(borderSlate[0], borderSlate[1], borderSlate[2]);
          pdf.roundedRect(renderX, y, cardFrameW, cardFrameH, 4, 4, 'FD');

          // Caption label
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(8);
          pdf.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
          const captionStr = `${titlePrefix}${ss.caption || 'Screenshot Evidence'}${ss.relatedQueryId && ss.relatedQueryId !== 'none' ? ` [Query: ${ss.relatedQueryId}]` : ''}`;
          pdf.text(pdf.splitTextToSize(captionStr, cardFrameW - 20)[0] || '', renderX + 10, y + 14);

          const format = ss.dataUrl.includes('image/png') ? 'PNG' : 'JPEG';
          pdf.addImage(ss.dataUrl, format, renderX + 8, y + 22, renderW, renderH);
          y += cardFrameH + 18;
        } catch (imgErr) {
          console.warn('Could not add image to PDF:', imgErr);
        }
      };

      // Reusable Dark SQL Code Editor Workbench Block for PDF
      const drawSqlEditorBlock = (qTitle, qDialect, queryStr, badgeRgb = secondaryRgb) => {
        if (!queryStr || !String(queryStr).trim()) return;
        const rawLines = String(queryStr).replace(/\r\n/g, '\n').split('\n');
        const headerBarHeight = 18;

        if (y + headerBarHeight + 30 > pageHeight - 40) {
          pdf.addPage();
          y = margin + 25;
        }

        // Clean Light SaaS Code Card Header
        pdf.setFillColor(cardBgSlate[0], cardBgSlate[1], cardBgSlate[2]);
        pdf.setDrawColor(borderSlate[0], borderSlate[1], borderSlate[2]);
        pdf.setLineWidth(0.7);
        pdf.roundedRect(margin, y, contentWidth, headerBarHeight + 2, 4, 4, 'FD');

        pdf.setFont('courier', 'bold');
        pdf.setFontSize(7.8);
        pdf.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        pdf.text('</>', margin + 8, y + 12.5);

        const dStr = String(qDialect || 'SQL').slice(0, 14);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(6.4);
        const dpW = pdf.getTextWidth(dStr) + 10;
        pdf.setFillColor(lavenderBg[0], lavenderBg[1], lavenderBg[2]);
        pdf.roundedRect(margin + 27, y + 4, dpW, 12, 3, 3, 'F');
        pdf.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        pdf.text(dStr, margin + 32, y + 12);

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(7.8);
        pdf.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
        const titleSnippet = pdf.splitTextToSize(qTitle, contentWidth - dpW - 105)[0] || '';
        pdf.text(titleSnippet, margin + 34 + dpW, y + 12.5);

        const linesLabel = `${rawLines.length} line${rawLines.length === 1 ? '' : 's'}`;
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(6.8);
        pdf.setTextColor(mutedSlate[0], mutedSlate[1], mutedSlate[2]);
        pdf.text(linesLabel, pageWidth - margin - pdf.getTextWidth(linesLabel) - 8, y + 12.5);

        y += headerBarHeight + 4;

        // Multi-page code line wrapping with line numbers gutter
        const gutterW = 26;
        const codeWidth = contentWidth - gutterW - 12;
        const codeLineH = 10.5;

        const displayLines = [];
        rawLines.forEach((lStr, lIdx) => {
          const wrapped = pdf.splitTextToSize(lStr || ' ', codeWidth);
          if (!wrapped || wrapped.length === 0) {
            displayLines.push({ num: lIdx + 1, text: '', isCont: false });
          } else {
            wrapped.forEach((wStr, wIdx) => {
              displayLines.push({
                num: wIdx === 0 ? (lIdx + 1) : '',
                text: wStr,
                isCont: wIdx > 0
              });
            });
          }
        });

        let linePtr = 0;
        while (linePtr < displayLines.length) {
          if (y + codeLineH + 16 > pageHeight - 35) {
            pdf.addPage();
            y = margin + 25;
            pdf.setFillColor(30, 41, 59);
            pdf.rect(margin, y, contentWidth, 13, 'F');
            pdf.setFont('helvetica', 'italic');
            pdf.setFontSize(7);
            pdf.setTextColor(148, 163, 184);
            pdf.text(`${qTitle} (continued...)`, margin + 8, y + 9.5);
            y += 13;
          }

          const availH = (pageHeight - 35) - y;
          const linesToDraw = Math.min(Math.floor(availH / codeLineH), displayLines.length - linePtr);
          const chunkH = linesToDraw * codeLineH + 4;

          // Dark code editor body background
          pdf.setFillColor(codeBgSlate[0], codeBgSlate[1], codeBgSlate[2]);
          pdf.roundedRect(margin, y, contentWidth, chunkH, 3.5, 3.5, 'F');

          // Gutter divider
          pdf.setDrawColor(51, 65, 85);
          pdf.line(margin + gutterW, y, margin + gutterW, y + chunkH);

          for (let i = 0; i < linesToDraw; i++) {
            const curItem = displayLines[linePtr + i];
            const curY = y + (i * codeLineH) + 8.5;

            if (curItem.num) {
              pdf.setFont('courier', 'normal');
              pdf.setFontSize(6.5);
              pdf.setTextColor(100, 116, 139);
              const nStr = String(curItem.num);
              pdf.text(nStr, margin + gutterW - pdf.getTextWidth(nStr) - 5, curY);
            }

            pdf.setFont('courier', 'normal');
            pdf.setFontSize(7.5);
            pdf.setTextColor(248, 250, 252);
            pdf.text(curItem.text, margin + gutterW + 6, curY);
          }

          y += chunkH + 2;
          linePtr += linesToDraw;
        }

        y += 16;
      };

      // SECTION 1: Data Architecture & System Specification
      renderSectionHeader('1', 'Data Architecture & System Specification', 'Database Catalogs, Schemas & Target Table Paths');

      if (srcEntries.length > 0) {
        const tblRows = srcEntries.map((e, idx) => {
          const fullPath = [e.catalog, e.schema, e.table].map(v => String(v || '').trim()).filter(Boolean).join('.') || 'N/A';
          return [
            String(idx + 1),
            e.catalog || '—',
            e.schema || '—',
            e.table || '—',
            fullPath
          ];
        });

        pdf.autoTable({
          startY: y,
          head: [['#', 'Database / Catalog', 'Schema', 'Table / View', 'Full Table Path']],
          body: tblRows,
          theme: 'plain',
          tableLineColor: borderSlate,
          tableLineWidth: 0.6,
          headStyles: { fillColor: lavenderBg, textColor: darkSlate, fontSize: 7.6, fontStyle: 'bold', lineWidth: { bottom: 0.6 }, lineColor: borderSlate },
          styles: { fontSize: 7.8, cellPadding: 4.5, textColor: bodySlate },
          alternateRowStyles: { fillColor: cardBgSlate },
          columnStyles: {
            0: { cellWidth: 26, halign: 'center' },
            4: { fontStyle: 'bold', textColor: darkSlate }
          },
          margin: { left: margin, right: margin }
        });

        y = pdf.lastAutoTable.finalY + 10;
      }

      const srcMeta = [
        ['Business Domain', doc.businessDomain || src.domain || 'N/A', 'Data Owner', src.dataOwner || doc.owner || 'N/A'],
        ['Technical Owner', src.technicalOwner || 'N/A', 'Upstream Dependencies', src.dependencies || 'N/A']
      ];

      pdf.autoTable({
        startY: y,
        head: [['Governance Field', 'Configured Value', 'Governance Field', 'Configured Value']],
        body: srcMeta,
        theme: 'plain',
        tableLineColor: borderSlate,
        tableLineWidth: 0.6,
        headStyles: { fillColor: lavenderBg, textColor: darkSlate, fontSize: 7.8, fontStyle: 'bold', lineWidth: { bottom: 0.6 }, lineColor: borderSlate },
        styles: { fontSize: 8, cellPadding: 4.5, textColor: bodySlate },
        alternateRowStyles: { fillColor: cardBgSlate },
        margin: { left: margin, right: margin }
      });

      y = pdf.lastAutoTable.finalY + 18;

      // Vector Table Lineage & Dependency Graph (when >= 2 nodes exist)
      if (typeof this.drawVectorLineageToPdf === 'function') {
        y = this.drawVectorLineageToPdf(pdf, doc, {
          y, margin, contentWidth, pageHeight, primaryRgb, secondaryRgb, borderSlate, cardBgSlate, darkSlate, bodySlate, mutedSlate
        });
      }

      // Dynamic Validation Parameters Table
      const dynamicFieldsList = (doc.dynamicInputs && doc.dynamicInputs.length > 0)
        ? doc.dynamicInputs
        : (doc.dynamicFields || []);

      if (dynamicFieldsList.length > 0) {
        const dynRows = dynamicFieldsList.map(f => [f.label || f.key || 'Field', f.value || 'N/A']);
        pdf.autoTable({
          startY: y,
          head: [['Dynamic Validation Parameter', 'Specification Value']],
          body: dynRows,
          theme: 'plain',
          tableLineColor: borderSlate,
          tableLineWidth: 0.6,
          headStyles: { fillColor: lavenderBg, textColor: darkSlate, fontSize: 7.6, fontStyle: 'bold', lineWidth: { bottom: 0.6 }, lineColor: borderSlate },
          styles: { fontSize: 7.5, cellPadding: 4.5, textColor: bodySlate },
          alternateRowStyles: { fillColor: cardBgSlate },
          margin: { left: margin, right: margin }
        });
        y = pdf.lastAutoTable.finalY + 18;
      }

      // Validated dbt Models Table
      if (doc.validatedModels && doc.validatedModels.length > 0) {
        const modelRows = doc.validatedModels.map((m, idx) => [
          `#${idx + 1} ${m.modelName || 'Unnamed'}`,
          m.upstreamSources || 'N/A',
          m.grain || 'N/A',
          m.materialization || 'Table',
          m.notes || 'Target certified model'
        ]);
        pdf.autoTable({
          startY: y,
          head: [['Validated dbt Model', 'Upstream Lineage', 'Grain / Unique Key', 'Materialization', 'Governance Notes']],
          body: modelRows,
          theme: 'plain',
          tableLineColor: borderSlate,
          tableLineWidth: 0.6,
          headStyles: { fillColor: lavenderBg, textColor: darkSlate, fontSize: 7.6, fontStyle: 'bold', lineWidth: { bottom: 0.6 }, lineColor: borderSlate },
          styles: { fontSize: 7.5, cellPadding: 4.5, textColor: bodySlate },
          alternateRowStyles: { fillColor: cardBgSlate },
          margin: { left: margin, right: margin }
        });
        y = pdf.lastAutoTable.finalY + 18;
      }

      // Validated Physical Tables Table
      if (doc.validatedTables && doc.validatedTables.length > 0) {
        const tableRows = doc.validatedTables.map((t, idx) => [
          `#${idx + 1} ${t.tableName || 'Unnamed'}`,
          t.schema || 'N/A',
          t.storageFormat || 'Parquet',
          t.partitionKeys || 'N/A',
          t.volume || 'N/A',
          t.notes || 'Monitored physical entity'
        ]);
        pdf.autoTable({
          startY: y,
          head: [['Validated Physical Table', 'Catalog / Schema', 'Format', 'Partition Keys', 'Estimated Volume', 'Storage Notes']],
          body: tableRows,
          theme: 'plain',
          tableLineColor: borderSlate,
          tableLineWidth: 0.6,
          headStyles: { fillColor: lavenderBg, textColor: darkSlate, fontSize: 7.6, fontStyle: 'bold', lineWidth: { bottom: 0.6 }, lineColor: borderSlate },
          styles: { fontSize: 7.5, cellPadding: 4.5, textColor: bodySlate },
          alternateRowStyles: { fillColor: cardBgSlate },
          margin: { left: margin, right: margin }
        });
        y = pdf.lastAutoTable.finalY + 18;
      }

      // Expected vs Actual Result Quality Comparison Callout Boxes
      if (doc.expectedResult || doc.actualResult) {
        const boxW = doc.actualResult ? ((contentWidth - 10) / 2) : contentWidth;
        const boxH = 38;
        if (y + boxH + 10 > pageHeight - 40) { pdf.addPage(); y = margin + 25; }

        if (doc.expectedResult) {
          pdf.setFillColor(239, 246, 255);
          pdf.setDrawColor(191, 219, 254);
          pdf.roundedRect(margin, y, boxW, boxH, 3, 3, 'FD');
          pdf.setFillColor(59, 130, 246);
          pdf.roundedRect(margin, y, 3.5, boxH, 1, 1, 'F');

          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(7.5);
          pdf.setTextColor(30, 64, 175);
          pdf.text('EXPECTED QUALITY STANDARD', margin + 9, y + 12);

          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(8);
          pdf.setTextColor(30, 58, 138);
          const splitExp = pdf.splitTextToSize(doc.expectedResult, boxW - 18);
          pdf.text(splitExp.slice(0, 2), margin + 9, y + 24);
        }

        if (doc.actualResult) {
          const actX = margin + boxW + 10;
          pdf.setFillColor(240, 253, 244);
          pdf.setDrawColor(187, 247, 208);
          pdf.roundedRect(actX, y, boxW, boxH, 3, 3, 'FD');
          pdf.setFillColor(34, 197, 94);
          pdf.roundedRect(actX, y, 3.5, boxH, 1, 1, 'F');

          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(7.5);
          pdf.setTextColor(22, 101, 52);
          pdf.text('ACTUAL AUDIT VERIFICATION', actX + 9, y + 12);

          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(8);
          pdf.setTextColor(20, 83, 45);
          const splitAct = pdf.splitTextToSize(doc.actualResult, boxW - 18);
          pdf.text(splitAct.slice(0, 2), actX + 9, y + 24);
        }

        y += boxH + 20;
      }

      // SECTION 2: SQL Workbench & Queries
      renderSectionHeader('2', section3Name, `${queries.length} ${queries.length === 1 ? 'Query' : 'Queries'}`);

      queries.forEach((qObj, qIdx) => {
        if (!qObj.query && !qObj.notes) return;
        if (y > pageHeight - 90) { pdf.addPage(); y = margin + 25; }

        const qTitle = `${queries.length > 1 ? `Query #${qIdx + 1}: ` : ''}${qObj.title || 'SQL Query'}`;
        const qDialect = qObj.dialect || doc.sqlDialect || 'SQL';

        if (qObj.notes) {
          pdf.setFont('helvetica', 'italic');
          pdf.setFontSize(8);
          pdf.setTextColor(mutedSlate[0], mutedSlate[1], mutedSlate[2]);
          pdf.text(`Purpose / Audit Note: ${qObj.notes}`, margin, y);
          y += 14;
        }

        if (qObj.query) {
          drawSqlEditorBlock(qTitle, qDialect, qObj.query, secondaryRgb);
        }

        // Screenshots linked under this query
        (doc.screenshots || []).filter(s => s.placement === 'under_query' && (s.relatedQueryId === qObj.id || s.relatedQueryId === 'all')).forEach(ss => {
          embedScreenshot(ss);
        });
      });

      // SECTION 3: Governance, Revision History & Sign-Off Approvals
      renderSectionHeader('3', 'Governance, Revision History & Sign-Off Approvals', 'Formal Traceability');

      const effectiveHistory = (doc.versionHistory && doc.versionHistory.length > 0)
        ? doc.versionHistory
        : [{
            version: doc.version || '1.0',
            timestamp: doc.updatedAt || doc.createdAt || new Date().toISOString(),
            author: (doc.usernames && doc.usernames[0]) || doc.owner || 'Lead Author',
            summary: 'Initial specification baseline & validation rules definition'
          }];

      if (pdfSettings.includeRevisionHistory !== false) {
        const revData = effectiveHistory.map(v => [
          `v${v.version || '1.0'}`,
          v.timestamp ? new Date(v.timestamp).toLocaleDateString() : 'N/A',
          v.author || v.changedBy || 'System',
          v.summary || v.notes || 'Document update and assertion snapshot'
        ]);

        pdf.autoTable({
          startY: y,
          head: [['Version', 'Snapshot Date', 'Author / Modifier', 'Change Summary & Release Notes']],
          body: revData,
          theme: 'plain',
          tableLineColor: borderSlate,
          tableLineWidth: 0.6,
          headStyles: { fillColor: lavenderBg, textColor: darkSlate, fontSize: 7.6, fontStyle: 'bold', lineWidth: { bottom: 0.6 }, lineColor: borderSlate },
          styles: { fontSize: 7.5, cellPadding: 4.5, textColor: bodySlate },
          alternateRowStyles: { fillColor: cardBgSlate },
          columnStyles: { 0: { cellWidth: 55, fontStyle: 'bold' }, 1: { cellWidth: 75 }, 2: { cellWidth: 100 } },
          margin: { left: margin, right: margin }
        });
        y = pdf.lastAutoTable.finalY + 18;
      }

      // Formal Sign-Off Approvals Table
      if (doc.approvals && doc.approvals.length > 0) {
        const appData = doc.approvals.map(a => [
          a.timestamp ? new Date(a.timestamp).toLocaleDateString() : 'Pending',
          a.reviewer || 'Governance Authority',
          a.status || 'Pending',
          a.comments || 'Enterprise data governance review.'
        ]);

        pdf.autoTable({
          startY: y,
          head: [['Sign-off Date', 'Reviewer / Authority', 'Governance Decision', 'Review Comments']],
          body: appData,
          theme: 'plain',
          tableLineColor: borderSlate,
          tableLineWidth: 0.6,
          headStyles: { fillColor: lavenderBg, textColor: darkSlate, fontSize: 7.6, fontStyle: 'bold', lineWidth: { bottom: 0.6 }, lineColor: borderSlate },
          styles: { fontSize: 8, cellPadding: 4.5, textColor: bodySlate },
          alternateRowStyles: { fillColor: cardBgSlate },
          didParseCell: (data) => {
            if (data.section === 'body' && data.column.index === 2) {
              const dec = String(data.cell.raw).toLowerCase();
              if (dec.includes('approved')) {
                data.cell.styles.textColor = [22, 101, 52];
                data.cell.styles.fillColor = [220, 252, 231];
                data.cell.styles.fontStyle = 'bold';
              } else if (dec.includes('reject')) {
                data.cell.styles.textColor = [153, 27, 27];
                data.cell.styles.fillColor = [254, 226, 226];
                data.cell.styles.fontStyle = 'bold';
              } else {
                data.cell.styles.textColor = [30, 64, 175];
                data.cell.styles.fillColor = [239, 246, 255];
                data.cell.styles.fontStyle = 'bold';
              }
            }
          },
          margin: { left: margin, right: margin }
        });
        y = pdf.lastAutoTable.finalY + 22;
      } else {
        pdf.setFont('helvetica', 'italic');
        pdf.setFontSize(7.5);
        pdf.setTextColor(mutedSlate[0], mutedSlate[1], mutedSlate[2]);
        pdf.text('No formal sign-off approvals recorded yet. Approvals can be submitted via Document Review.', margin, y);
        y += 18;
      }

      // SECTION 7: Official Governance & Sign-Off Certification Block
      const certBoxH = 46;
      if (y + certBoxH + 20 > pageHeight - 35) { pdf.addPage(); y = margin + 25; }

      pdf.setFillColor(cardBgSlate[0], cardBgSlate[1], cardBgSlate[2]);
      pdf.setDrawColor(borderSlate[0], borderSlate[1], borderSlate[2]);
      pdf.roundedRect(margin, y, contentWidth, certBoxH, 4, 4, 'FD');

      // Top colored accent border on certificate
      pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
      pdf.roundedRect(margin, y, contentWidth, 3, 1, 1, 'F');

      // Certificate header
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8);
      pdf.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
      pdf.text('OFFICIAL DATA GOVERNANCE RECORD & AUDIT APPROVAL', margin + 10, y + 14);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      pdf.setTextColor(bodySlate[0], bodySlate[1], bodySlate[2]);
      pdf.text(`Certified By: ${this.currentUser || (doc.usernames && doc.usernames[0]) || doc.owner || 'Lead Data Governance Officer'}`, margin + 10, y + 26);
      pdf.text(`Audit Timestamp: ${new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC  •  Status: ${docStatus.toUpperCase()}  •  Version: ${doc.version || '1.0'}`, margin + 10, y + 37);

      y += certBoxH + 22;

      // SECTION 0B: HYBRID BREAKDOWN STRUCTURE (when Breakdown module is enabled in a Hybrid doc)
      if (hasMod('breakdown') && doc && doc.breakdown && Array.isArray(doc.breakdown.items) && doc.breakdown.items.length > 0 && typeof this.computeBreakdownHierarchy === 'function') {
        if (y > pageHeight - 160) {
          pdf.addPage();
          y = margin + 25;
        }
        renderSectionHeader('0B', 'Hierarchical Breakdown Structure', `${doc.breakdown.items.length} Items`);
        const hInfo = this.computeBreakdownHierarchy(doc.breakdown.items);
        const brkRows = doc.breakdown.items.map((it, idx) => {
          const m = hInfo.meta[idx] || { wbs: String(idx + 1), level: 0 };
          const indent = '    '.repeat(m.level);
          return [m.wbs, `${indent}${it.title || 'Untitled'}`, it.owner || '—', it.actionType || '—', it.actionDate || '—'];
        });
        pdf.autoTable({
          startY: y,
          head: [['WBS', 'Item / Deliverable', 'Owner', 'Action Type', 'Action Date']],
          body: brkRows,
          theme: 'plain',
          tableLineColor: borderSlate,
          tableLineWidth: 0.6,
          headStyles: { fillColor: deepNavyHeader, textColor: [255, 255, 255], fontSize: 7.5, fontStyle: 'bold' },
          styles: { fontSize: 7.3, cellPadding: 4.5, textColor: bodySlate, lineColor: borderSlate, lineWidth: { bottom: 0.5 } },
          columnStyles: { 0: { cellWidth: 38, fontStyle: 'bold', halign: 'center' } },
          didParseCell: (data) => {
            if (data.section === 'body') {
              const m = hInfo.meta[data.row.index];
              if (m && m.level === 0) {
                data.cell.styles.fillColor = cardBgSlate;
                data.cell.styles.fontStyle = 'bold';
                data.cell.styles.textColor = darkSlate;
              }
            }
          },
          margin: { left: margin, right: margin }
        });
        y = pdf.lastAutoTable.finalY + 18;
      }

      // SECTION 4: Documentation Notes & Technical Annotations (if present)
      const docNotesPlain = this.htmlToPlainText(doc.notes);
      if (docNotesPlain) {
        if (y > pageHeight - 160) {
          pdf.addPage();
          y = margin + 25;
        }
        renderSectionHeader('4', 'Documentation Notes & Technical Annotations', 'Operational guidelines, runbook caveats & engineering observations');
        y = this.renderNotesHtmlToPdf(pdf, doc.notes, margin, y, contentWidth, pageHeight, primaryRgb, borderSlate, cardBgSlate, bodySlate, mutedSlate);
        y += 18;
      }

      // APPENDIX: Visual Screenshot Evidence
      const appendixScreenshots = (doc.screenshots || []).filter(s => s.placement === 'appendix' || (!s.placement));
      if (appendixScreenshots.length > 0) {
        if (y > pageHeight - 160) {
          pdf.addPage();
          y = margin + 25;
        }
        renderSectionHeader('App', 'Visual Screenshot Evidence Appendix', `${appendixScreenshots.length} Supporting Artifacts`);
        appendixScreenshots.forEach((ss, idx) => {
          embedScreenshot(ss, `Evidence #${idx + 1}: `);
        });
      }

      // AUTHOR & USER CONTACT SIGN-OFF BLOCK
      // Displayed at the end of generated documents if any value (username, useremail, userphone) is provided
      const uContact = this.getUserInfo(doc);
      const hasUserContact = Boolean(uContact && (uContact.username || uContact.useremail || uContact.userphone));
      if (hasUserContact) {
        const contactBoxH = 34;
        if (y + contactBoxH + 20 > pageHeight - 35) {
          pdf.addPage();
          y = margin + 25;
        }

        pdf.setFillColor(cardBgSlate[0], cardBgSlate[1], cardBgSlate[2]);
        pdf.setDrawColor(borderSlate[0], borderSlate[1], borderSlate[2]);
        pdf.roundedRect(margin, y, contentWidth, contactBoxH, 4, 4, 'FD');

        // Top accent line
        pdf.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
        pdf.roundedRect(margin, y, contentWidth, 2.5, 1, 1, 'F');

        // Header
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8);
        pdf.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        pdf.text('DOCUMENT AUTHOR & CONTACT DETAILS', margin + 10, y + 12);

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7.5);
        pdf.setTextColor(bodySlate[0], bodySlate[1], bodySlate[2]);

        const contactDetails = [];
        if (uContact.username) contactDetails.push(`Author: ${uContact.username}`);
        if (uContact.useremail) contactDetails.push(`Email: ${uContact.useremail}`);
        if (uContact.userphone) contactDetails.push(`Phone: ${uContact.userphone}`);

        pdf.text(contactDetails.join('   •   '), margin + 10, y + 21);

        pdf.setFontSize(6.5);
        pdf.setTextColor(mutedSlate[0], mutedSlate[1], mutedSlate[2]);
        pdf.text('Direct inquiries regarding this validation specification to the author contact details above.', margin + 10, y + 28);

        y += contactBoxH + 22;
      }

      // Clean up any trailing blank pages
      while (pdf.internal.getNumberOfPages() > 1) {
        const lastPageNum = pdf.internal.getNumberOfPages();
        const pageData = pdf.internal.pages[lastPageNum];
        const hasContent = Array.isArray(pageData) && pageData.some(entry => {
          if (typeof entry !== 'string') return false;
          return /\b(Tj|TJ|re|f|S|B|Do)\b/.test(entry) || entry.includes('Tj') || entry.includes('re') || entry.includes('Do');
        });
        if (!hasContent) {
          pdf.deletePage(lastPageNum);
        } else {
          break;
        }
      }

      // Running Headers, Watermark & Page Footers
      const totalPages = pdf.internal.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        pdf.setPage(i);

        // Watermark: disabled per user request to keep document clean and free of "FOR REVIEW ONLY" watermark
        // (Clean presentation across all pages)

        // Optional diagonal watermark from Custom PDF Branding Studio
        if (effectiveWm && (!pdfBrand.watermarkOnCoverOnly || i === 1) && typeof this.drawPdfWatermark === 'function') {
          this.drawPdfWatermark(pdf, effectiveWm, pageWidth, pageHeight, {
            angle: pdfBrand.watermarkAngle,
            size: pdfBrand.watermarkSize,
            darkSurface: i === 1 && isDarkCover && coverEnabled
          });
        }

        // Running Header on Pages 2+
        if (i > 1) {
          // Top mini accent line
          pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
          pdf.rect(0, 0, pageWidth, 2.5, 'F');

          let headerLeftX = margin;
          if (logoToDraw) {
            try {
              const format = logoToDraw.includes('image/jpeg') ? 'JPEG' : 'PNG';
              pdf.addImage(logoToDraw, format, margin, 12, 12, 12);
              headerLeftX += 16;
            } catch (e) {}
          }

          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7.5);
          pdf.setTextColor(mutedSlate[0], mutedSlate[1], mutedSlate[2]);
          const headerLeft = `Doc ID: ${doc.id}  •  ${doc.title || `${profile.name || 'Technical'} Specification`} (v${doc.version || '1.0'})`;
          pdf.text(pdf.splitTextToSize(headerLeft, contentWidth - 170)[0] || '', headerLeftX, 21.5);

          const headerRight = `${(pdfBrand.classificationBadge || 'CONFIDENTIAL').toUpperCase()}  •  ${docStatus.toUpperCase()}`;
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(7);
          pdf.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
          pdf.text(headerRight, pageWidth - margin - pdf.getTextWidth(headerRight), 21.5);

          pdf.setDrawColor(borderSlate[0], borderSlate[1], borderSlate[2]);
          pdf.setLineWidth(0.5);
          pdf.line(margin, 26, pageWidth - margin, 26);
        }

        // Cover footer suppression check
        const skipFooter = (i === 1 && coverEnabled && pdfBrand.showCoverFooter === false);
        if (!skipFooter) {
          const isDarkPg = (i === 1 && isDarkCover && coverEnabled);
          if (!isDarkPg && !(i === 1 && (isSplitHero || coverLayout === 'centered-minimal'))) {
            // Subtle bottom-left lavender accent wave
            pdf.setFillColor(238, 240, 254);
            pdf.ellipse(26, pageHeight + 8, 92, 34, 'F');
          }

          const ftLeft = (i === 1 && isSplitHero) ? cLeft : margin;
          pdf.setDrawColor(isDarkPg ? 51 : borderSlate[0], isDarkPg ? 65 : borderSlate[1], isDarkPg ? 85 : borderSlate[2]);
          pdf.setLineWidth(0.5);
          pdf.line(ftLeft, pageHeight - 26, pageWidth - margin, pageHeight - 26);

          const ftCol = isDarkPg ? [148, 163, 184] : mutedSlate;
          drawInfoMiniIcon(ftLeft + 5, pageHeight - 14.5, 4.2, ftCol);
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(6.8);
          pdf.setTextColor(ftCol[0], ftCol[1], ftCol[2]);

          const footerNote = pdfBrand.footerText || branding.footerText || (profile.branding && profile.branding.footerText) || `${profile.name || 'Data'} Documenter  •  Enterprise Specification  •  Internal Confidential`;
          pdf.text(footerNote, ftLeft + 13, pageHeight - 12.2);

          if (branding.showPageNumbers !== false && pdfBrand.showPageNumbers !== false) {
            const pageStr = `Page ${i} of ${totalPages}`;
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(7);
            pdf.setTextColor(isDarkPg ? 241 : darkSlate[0], isDarkPg ? 245 : darkSlate[1], isDarkPg ? 249 : darkSlate[2]);
            pdf.text(pageStr, pageWidth - margin - pdf.getTextWidth(pageStr), pageHeight - 12.2);
          }
        }
      }

      const filename = `DQD-${doc.id}-${new Date().toISOString().slice(0, 10)}.pdf`;
      if (options && options.returnArrayBuffer) {
        return pdf.output('arraybuffer');
      }
      pdf.save(filename);
      this.showToast('Enterprise PDF Report generated and downloaded', 'success');
      return filename;
    },
  };

  if (window.DQD_App) {
    Object.assign(window.DQD_App, PdfReportModule);
  }
})();
