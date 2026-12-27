import { useEffect, useRef } from 'react'
import cytoscape from 'cytoscape'
import { INDICATOR_LABELS, shortRef } from '../../reports/reportLabels.js'

const ROW_GAP = 70        // space between rows
const COLUMN_GAP = 220    // space between the reports column and the evidence column

// Read colours from tokens.css, so the graph matches the light or dark theme
function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

function shorten(value, max = 34) {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value
}

function buildElements(links) {
  const reportNodes = []
  const evidenceNodes = []
  const edges = []
  const seenEvidence = new Set()

  for (const link of links) {
    const reportId = `report:${link.report.id}`
    reportNodes.push({
      data: { id: reportId, label: shortRef(link.report.id) },
      classes: `report ${link.review_status}`,
    })

    for (const item of link.shared) {
      const evidenceId = `evidence:${item.type}:${item.value}`
      // The same evidence appears once, connected to every report that has it
      if (!seenEvidence.has(evidenceId)) {
        seenEvidence.add(evidenceId)
        evidenceNodes.push({
          data: { id: evidenceId, label: `${INDICATOR_LABELS[item.type]}  ${shorten(item.value)}` },
          classes: 'evidence',
        })
      }
      edges.push({
        data: { id: `${reportId}->${evidenceId}`, source: reportId, target: evidenceId },
        classes: link.review_status,
      })
    }
  }

  // Two columns: reports on the left, evidence on the right, both centred vertically
  const offset = ((reportNodes.length - evidenceNodes.length) * ROW_GAP) / 2
  reportNodes.forEach((node, index) => {
    node.position = { x: 0, y: index * ROW_GAP }
  })
  evidenceNodes.forEach((node, index) => {
    node.position = { x: COLUMN_GAP, y: offset + index * ROW_GAP }
  })

  return [...reportNodes, ...evidenceNodes, ...edges]
}

function buildStyle() {
  // Read the colours at the moment of drawing, so they always match the current theme
  const colors = {
    text: cssVar('--color-text'),
    muted: cssVar('--color-text-muted'),
    border: cssVar('--color-border'),
    surface: cssVar('--color-surface'),
    confirmed: cssVar('--color-safe'),
    review: cssVar('--color-suspicious'),
    evidence: cssVar('--color-link'),
    font: cssVar('--font-family'),
  }

  return [
    {
      selector: 'node',
      style: {
        label: 'data(label)',
        color: colors.text,
        'font-family': colors.font,
        'font-size': 13,
      },
    },
    {
      selector: 'node.report',
      style: {
        shape: 'round-rectangle',
        width: 96,
        height: 34,
        'background-color': colors.surface,
        'border-width': 2,
        'border-color': colors.review,
        'text-valign': 'center',
        'text-halign': 'center',
        'font-weight': 700,
      },
    },
    { selector: 'node.report.approved', style: { 'border-color': colors.confirmed } },
    { selector: 'node.report.rejected', style: { 'border-color': colors.border, opacity: 0.45 } },
    {
      selector: 'node.evidence',
      style: {
        shape: 'ellipse',
        width: 16,
        height: 16,
        'background-color': colors.evidence,
        color: colors.muted,
        'text-valign': 'center',
        'text-halign': 'right',   // text beside the dot, so lines never cross it
        'text-margin-x': 10,
      },
    },
    { selector: 'edge', style: { width: 2, 'line-color': colors.review, 'curve-style': 'bezier' } },
    { selector: 'edge.approved', style: { 'line-color': colors.confirmed } },
    { selector: 'edge.rejected', style: { 'line-color': colors.border, 'line-style': 'dashed', opacity: 0.45 } },
  ]
}

function CaseGraph({ links }) {
  const containerRef = useRef(null)

  useEffect(() => {
    const cy = cytoscape({
      container: containerRef.current,
      elements: buildElements(links),
      layout: { name: 'preset', padding: 40 },   // use the positions we calculated
      minZoom: 0.4,
      maxZoom: 1.3,                               // never too small or too large
      wheelSensitivity: 0.2,
      style: buildStyle(),
    })

    // Repaint the graph when the user switches between light and dark mode
    const observer = new MutationObserver(() => cy.style(buildStyle()))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

    // Remove the old graph when the case changes or the page closes
    return () => {
      observer.disconnect()
      cy.destroy()
    }
  }, [links])

  return (
    <div className="case-graph-wrapper">
      <div
        ref={containerRef}
        className="case-graph"
        role="img"
        aria-label="Graph of the linked reports and the evidence they share"
      />
      <ul className="case-graph__legend">
        <li><span className="case-graph__key case-graph__key--review" /> Report to review</li>
        <li><span className="case-graph__key case-graph__key--confirmed" /> Confirmed report</li>
        <li><span className="case-graph__key case-graph__key--evidence" /> Shared evidence</li>
      </ul>
    </div>
  )
}

export default CaseGraph