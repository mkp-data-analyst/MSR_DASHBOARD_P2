import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'

/**
 * MKP Group | MSR_DASHBOARD_P2 High-Fidelity PDF Export Service
 * 
 * Powered by jsPDF & html2canvas.
 * Features:
 * - High-DPI retina canvas capture (scale: 2)
 * - Safe pre-flight animation settling (prevents clipped charts or mid-animation states)
 * - Executive MKP Group header, timestamp, metadata banner, and footer pagination
 * - Flexible portrait or landscape orientation
 */

export async function exportDashboardToPDF(elementOrId, options = {}) {
  const {
    filename = `MKP_MSR_Executive_Report_${new Date().toISOString().split('T')[0]}.pdf`,
    title = 'MKP Group | Monthly Sales Report (MSR) Executive Intelligence',
    subtitle = 'Commercial Vehicle Wholesale & Distribution Operations',
    orientation = 'landscape',
    user = null,
    onStatusChange = () => {},
  } = options

  try {
    onStatusChange('Preparing report layout and rendering charts...')

    // 1. Locate DOM element
    const element =
      typeof elementOrId === 'string'
        ? document.getElementById(elementOrId)
        : elementOrId

    if (!element) {
      throw new Error(`Target container element not found for PDF generation.`)
    }

    // 2. Wait for fonts and all active CSS/SVG animations to settle
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready
    }

    // Add temporary export class to freeze animations and force clean high-contrast styles
    element.classList.add('pdf-capture-active')

    // Yield two animation frames to ensure SVG charts (Recharts) settle their final paths
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    await new Promise((resolve) => setTimeout(resolve, 350))

    onStatusChange('Capturing high-resolution visual snapshot...')

    // 3. Render DOM to canvas with html2canvas (Retina scale: 2)
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      logging: false,
      backgroundColor: '#ffffff',
      windowWidth: 1440,
      onclone: (clonedDoc) => {
        // Ensure cloned element has no scrollbars or clipped overflow
        const target = clonedDoc.getElementById(typeof elementOrId === 'string' ? elementOrId : '')
        if (target) {
          target.style.overflow = 'visible'
          target.style.maxHeight = 'none'
        }
      },
    })

    // Clean up temporary DOM class
    element.classList.remove('pdf-capture-active')

    onStatusChange('Formatting executive A4 document...')

    // 4. Construct jsPDF instance
    const isLandscape = orientation === 'landscape'
    const pdf = new jsPDF({
      orientation: isLandscape ? 'landscape' : 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    })

    const pageWidth = isLandscape ? 297 : 210
    const pageHeight = isLandscape ? 210 : 297
    const margin = 12

    // Header Banner
    pdf.setFillColor(15, 23, 42) // Slate 900
    pdf.rect(0, 0, pageWidth, 20, 'F')

    // MKP Brand Accent Stripe
    pdf.setFillColor(37, 99, 235) // Blue 600
    pdf.rect(0, 20, pageWidth, 1.5, 'F')

    // Header Text
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(11)
    pdf.setTextColor(255, 255, 255)
    pdf.text(title, margin, 12)

    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(8)
    pdf.setTextColor(148, 163, 184) // Slate 400
    const generatedDate = new Date().toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
    pdf.text(
      `Generated: ${generatedDate} | User: ${user?.display_name || 'MKP Analyst'} (${user?.role || 'Admin'})`,
      pageWidth - margin,
      12,
      { align: 'right' }
    )

    // Calculate canvas image dimensions preserving aspect ratio
    const contentWidth = pageWidth - margin * 2
    const contentHeight = (canvas.height * contentWidth) / canvas.width

    const imgData = canvas.toDataURL('image/png', 0.95)

    // Check if image fits on single page or needs multi-page pagination
    const startY = 26
    const availableHeight = pageHeight - startY - 14

    if (contentHeight <= availableHeight) {
      // Single Page Fits Cleanly
      pdf.addImage(imgData, 'PNG', margin, startY, contentWidth, contentHeight, '', 'FAST')
    } else {
      // Multi-Page Splitting
      let heightLeft = contentHeight
      let position = startY
      let pageNumber = 1

      pdf.addImage(imgData, 'PNG', margin, position, contentWidth, contentHeight, '', 'FAST')
      heightLeft -= availableHeight

      while (heightLeft > 0) {
        position = -(pageHeight * pageNumber - startY)
        pdf.addPage()
        pageNumber++

        // Top banner on subsequent pages
        pdf.setFillColor(15, 23, 42)
        pdf.rect(0, 0, pageWidth, 12, 'F')
        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(9)
        pdf.setTextColor(255, 255, 255)
        pdf.text(`${title} (Page ${pageNumber})`, margin, 8)

        pdf.addImage(imgData, 'PNG', margin, position, contentWidth, contentHeight, '', 'FAST')
        heightLeft -= pageHeight
      }
    }

    // Executive Footer
    const totalPages = pdf.getNumberOfPages()
    for (let p = 1; p <= totalPages; p++) {
      pdf.setPage(p)
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(7)
      pdf.setTextColor(148, 163, 184)
      pdf.text(
        'CONFIDENTIAL - MKP GROUP AUTOMOTIVE DISTRIBUTION & FLEET INTELLIGENCE',
        margin,
        pageHeight - 5
      )
      pdf.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 5, {
        align: 'right',
      })
    }

    onStatusChange('Saving PDF document...')
    pdf.save(filename)

    return {
      success: true,
      filename,
      pages: totalPages,
    }
  } catch (err) {
    console.error('[pdfExportService] PDF export error:', err)
    throw err
  }
}
