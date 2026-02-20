'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import {
  FiMap,
  FiSend,
  FiClock,
  FiCheckCircle,
  FiAlertTriangle,
  FiMail,
  FiCalendar,
  FiUsers,
  FiRefreshCw,
  FiDownload,
  FiTrash2,
  FiChevronDown,
  FiChevronUp,
  FiEye,
  FiArchive,
  FiActivity,
  FiZap,
  FiTrendingUp,
  FiLayers,
  FiHash,
  FiExternalLink,
  FiGrid,
  FiTarget,
  FiInfo,
  FiLoader,
} from 'react-icons/fi'

// ============================================================
// TypeScript Interfaces
// ============================================================

interface Feature {
  name: string
  status: string
  priority: string
  description: string
  stakeholder_feedback: string
  timeline: string
}

interface ChangeHighlight {
  change_type: string
  description: string
  source: string
}

interface RoadmapData {
  executive_summary: string
  features: Feature[]
  change_highlights: ChangeHighlight[]
  timeline_context: string
  version: string
  generated_at: string
}

interface RoadmapVersion {
  id: string
  version: string
  generated_at: string
  approved_at: string
  executive_summary: string
  features: Feature[]
  change_highlights: ChangeHighlight[]
  timeline_context: string
  distributed: boolean
  distributed_at?: string
}

interface DistributionRecipient {
  email: string
  name: string
  delivery_status: string
}

interface DistributionResult {
  status: string
  recipients: DistributionRecipient[]
  total_sent: number
  sent_at: string
  version_distributed: string
}

interface AgentInfo {
  id: string
  name: string
  purpose: string
}

// ============================================================
// Constants
// ============================================================

const COORDINATOR_AGENT_ID = '69988a865d2326ad4d26cb63'
const DISTRIBUTION_AGENT_ID = '69988a99bf6ce2c35b435a43'
const STORAGE_KEY = 'roadmap_versions'

const AGENTS: AgentInfo[] = [
  { id: COORDINATOR_AGENT_ID, name: 'Roadmap Coordinator', purpose: 'Orchestrates Teams, Gmail, and Calendar agents to compile roadmap updates' },
  { id: DISTRIBUTION_AGENT_ID, name: 'Distribution Agent', purpose: 'Sends compiled roadmaps to stakeholders via Gmail' },
]

type TabKey = 'dashboard' | 'generate' | 'history' | 'distribute'

// ============================================================
// Helper Functions
// ============================================================

const parseAgentResponse = (result: any): any => {
  if (!result?.success) return null
  const data = result?.response?.result
  if (!data) return null
  if (typeof data === 'string') {
    try {
      return JSON.parse(data)
    } catch {
      return null
    }
  }
  return data
}

const loadVersions = (): RoadmapVersion[] => {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const saveVersions = (versions: RoadmapVersion[]) => {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(versions))
  } catch {
    // storage full or unavailable
  }
}

const generateId = (): string => {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9)
}

const getPriorityColor = (priority: string): string => {
  const p = (priority ?? '').toLowerCase()
  if (p === 'high' || p === 'critical') return 'bg-red-500/20 text-red-400 border-red-500/30'
  if (p === 'medium') return 'bg-amber-500/20 text-amber-400 border-amber-500/30'
  if (p === 'low') return 'bg-green-500/20 text-green-400 border-green-500/30'
  return 'bg-gray-500/20 text-gray-400 border-gray-500/30'
}

const getStatusColor = (status: string): string => {
  const s = (status ?? '').toLowerCase()
  if (s.includes('progress') || s.includes('active')) return 'bg-blue-500/20 text-blue-400 border-blue-500/30'
  if (s.includes('plan') || s.includes('proposed')) return 'bg-purple-500/20 text-purple-400 border-purple-500/30'
  if (s.includes('complet') || s.includes('done') || s.includes('shipped')) return 'bg-green-500/20 text-green-400 border-green-500/30'
  if (s.includes('delay') || s.includes('blocked') || s.includes('risk')) return 'bg-red-500/20 text-red-400 border-red-500/30'
  return 'bg-gray-500/20 text-gray-400 border-gray-500/30'
}

const getChangeTypeColor = (type: string): string => {
  const t = (type ?? '').toLowerCase()
  if (t.includes('new') || t.includes('add')) return 'bg-green-500/20 text-green-400 border-green-500/30'
  if (t.includes('update') || t.includes('change') || t.includes('modif')) return 'bg-blue-500/20 text-blue-400 border-blue-500/30'
  if (t.includes('remove') || t.includes('deprec') || t.includes('drop')) return 'bg-red-500/20 text-red-400 border-red-500/30'
  if (t.includes('delay') || t.includes('risk')) return 'bg-amber-500/20 text-amber-400 border-amber-500/30'
  return 'bg-gray-500/20 text-gray-400 border-gray-500/30'
}

const formatDate = (dateStr: string): string => {
  if (!dateStr) return 'N/A'
  try {
    const d = new Date(dateStr)
    if (isNaN(d.getTime())) return dateStr
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  } catch {
    return dateStr
  }
}

// ============================================================
// Markdown Renderer
// ============================================================

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold text-white">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1 text-gray-200">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1 text-gray-100">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2 text-white">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm text-gray-300">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm text-gray-300">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm text-gray-300">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ============================================================
// Error Boundary
// ============================================================

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-900 text-white">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-gray-400 mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-blue-600 text-white rounded-md text-sm hover:bg-blue-500 transition-colors"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ============================================================
// Sub-components
// ============================================================

function Badge({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${className ?? 'bg-gray-500/20 text-gray-400 border-gray-500/30'}`}>
      {children}
    </span>
  )
}

function Spinner({ size = 'sm' }: { size?: 'sm' | 'md' | 'lg' }) {
  const sizeClass = size === 'lg' ? 'w-8 h-8' : size === 'md' ? 'w-5 h-5' : 'w-4 h-4'
  return <FiLoader className={`${sizeClass} animate-spin text-blue-400`} />
}

function StatusMessage({ type, message }: { type: 'success' | 'error' | 'info' | 'warning'; message: string }) {
  if (!message) return null
  const config = {
    success: { bg: 'bg-green-500/10 border-green-500/30', text: 'text-green-400', Icon: FiCheckCircle },
    error: { bg: 'bg-red-500/10 border-red-500/30', text: 'text-red-400', Icon: FiAlertTriangle },
    info: { bg: 'bg-blue-500/10 border-blue-500/30', text: 'text-blue-400', Icon: FiInfo },
    warning: { bg: 'bg-amber-500/10 border-amber-500/30', text: 'text-amber-400', Icon: FiAlertTriangle },
  }
  const c = config[type]
  return (
    <div className={`flex items-start gap-3 p-3 rounded-lg border ${c.bg}`}>
      <c.Icon className={`w-4 h-4 mt-0.5 flex-shrink-0 ${c.text}`} />
      <p className={`text-sm ${c.text}`}>{message}</p>
    </div>
  )
}

function EmptyState({ icon: Icon, title, description }: { icon: React.ComponentType<{ className?: string }>; title: string; description: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-16 h-16 rounded-2xl bg-gray-800 border border-gray-700 flex items-center justify-center mb-4">
        <Icon className="w-8 h-8 text-gray-500" />
      </div>
      <h3 className="text-lg font-medium text-gray-300 mb-1">{title}</h3>
      <p className="text-sm text-gray-500 max-w-sm">{description}</p>
    </div>
  )
}

// ============================================================
// Progress Steps for Generation
// ============================================================

const GENERATION_STEPS = [
  { label: 'Collecting Teams feedback...', icon: FiUsers, duration: 3000 },
  { label: 'Scanning Gmail threads...', icon: FiMail, duration: 4000 },
  { label: 'Reviewing Calendar events...', icon: FiCalendar, duration: 3000 },
  { label: 'Compiling roadmap...', icon: FiMap, duration: 5000 },
]

function GenerationProgress({ currentStep }: { currentStep: number }) {
  return (
    <div className="space-y-3 max-w-md mx-auto">
      {GENERATION_STEPS.map((step, idx) => {
        const StepIcon = step.icon
        const isActive = idx === currentStep
        const isDone = idx < currentStep
        return (
          <div key={idx} className={`flex items-center gap-3 p-3 rounded-lg transition-all duration-300 ${isActive ? 'bg-blue-500/10 border border-blue-500/30' : isDone ? 'bg-green-500/5 border border-green-500/20' : 'bg-gray-800/50 border border-gray-700/50'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${isDone ? 'bg-green-500/20' : isActive ? 'bg-blue-500/20' : 'bg-gray-700/50'}`}>
              {isDone ? (
                <FiCheckCircle className="w-4 h-4 text-green-400" />
              ) : isActive ? (
                <Spinner />
              ) : (
                <StepIcon className="w-4 h-4 text-gray-500" />
              )}
            </div>
            <span className={`text-sm ${isDone ? 'text-green-400' : isActive ? 'text-blue-400 font-medium' : 'text-gray-500'}`}>
              {step.label}
            </span>
          </div>
        )
      })}
    </div>
  )
}

// ============================================================
// Sample Data
// ============================================================

const SAMPLE_ROADMAP: RoadmapData = {
  executive_summary: 'This quarter, the product team is focused on three key areas: improving user onboarding conversion (+15% target), launching the new analytics dashboard for enterprise customers, and migrating the backend to a microservices architecture. Key feedback from stakeholders indicates strong demand for real-time collaboration features, which has been prioritized for Q3.',
  features: [
    { name: 'User Onboarding Redesign', status: 'In Progress', priority: 'High', description: 'Complete redesign of the onboarding flow with interactive tutorials, progressive disclosure, and personalized setup wizards.', stakeholder_feedback: 'Sales team reports 30% of trial users drop off at step 3. Need simplified flow with skip options.', timeline: 'Q2 2025 - Week 8' },
    { name: 'Enterprise Analytics Dashboard', status: 'Planned', priority: 'High', description: 'New analytics module with custom report builder, scheduled exports, and role-based data access for enterprise tier.', stakeholder_feedback: 'Top 3 enterprise clients requested this in QBRs. Critical for retention.', timeline: 'Q2 2025 - Week 12' },
    { name: 'Real-time Collaboration', status: 'Proposed', priority: 'Medium', description: 'Multi-user real-time editing with presence indicators, commenting, and conflict resolution.', stakeholder_feedback: 'Feature request #1 in user surveys for 3 consecutive quarters.', timeline: 'Q3 2025' },
    { name: 'API Rate Limiting v2', status: 'In Progress', priority: 'Medium', description: 'Implement adaptive rate limiting with burst allowances and per-endpoint configuration.', stakeholder_feedback: 'Engineering flagged current system as bottleneck for growth.', timeline: 'Q2 2025 - Week 6' },
    { name: 'Dark Mode Support', status: 'Completed', priority: 'Low', description: 'System-wide dark mode with automatic OS detection and user preference persistence.', stakeholder_feedback: 'Highly requested by developer community. Positive reception in beta.', timeline: 'Q1 2025 - Shipped' },
  ],
  change_highlights: [
    { change_type: 'New Addition', description: 'Real-time collaboration feature added to roadmap based on Q1 survey results.', source: 'User Feedback Survey' },
    { change_type: 'Timeline Update', description: 'Enterprise Analytics Dashboard pushed from Week 10 to Week 12 due to API dependency.', source: 'Engineering Standup' },
    { change_type: 'Priority Change', description: 'API Rate Limiting elevated from Low to Medium priority after scaling incident.', source: 'Incident Report #247' },
    { change_type: 'Completion', description: 'Dark Mode Support shipped and received positive feedback from beta users.', source: 'Release Notes' },
  ],
  timeline_context: 'The team is on track for Q2 deliverables with 2 features in active development. The onboarding redesign is the critical path item. Calendar review shows 3 stakeholder demos scheduled in the next 2 weeks, requiring stable staging environments. Sprint velocity has been consistent at 42 story points.',
  version: 'v2.4.1',
  generated_at: new Date().toISOString(),
}

const SAMPLE_VERSIONS: RoadmapVersion[] = [
  {
    id: 'sample-1',
    version: 'v2.4.0',
    generated_at: new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString(),
    approved_at: new Date(Date.now() - 7 * 24 * 3600 * 1000 + 3600000).toISOString(),
    executive_summary: 'Q2 roadmap baseline established. Focus areas: onboarding, analytics, and infrastructure improvements. Three major features scheduled.',
    features: SAMPLE_ROADMAP.features.slice(0, 3),
    change_highlights: SAMPLE_ROADMAP.change_highlights.slice(0, 2),
    timeline_context: 'Sprint planning completed. Team capacity at 85%. Two contractors joining Week 3.',
    distributed: true,
    distributed_at: new Date(Date.now() - 6 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: 'sample-2',
    version: 'v2.3.0',
    generated_at: new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString(),
    approved_at: new Date(Date.now() - 14 * 24 * 3600 * 1000 + 3600000).toISOString(),
    executive_summary: 'End of Q1 review. Dark mode shipped successfully. Beginning Q2 planning phase with stakeholder input collection.',
    features: SAMPLE_ROADMAP.features.slice(3),
    change_highlights: SAMPLE_ROADMAP.change_highlights.slice(2),
    timeline_context: 'Q1 retrospective completed. Velocity trending upward. Good momentum heading into Q2.',
    distributed: false,
  },
]

// ============================================================
// Main Page Component
// ============================================================

export default function Page() {
  // Navigation
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard')

  // Sample data toggle
  const [showSampleData, setShowSampleData] = useState(false)

  // Generate tab state
  const [generating, setGenerating] = useState(false)
  const [genStep, setGenStep] = useState(0)
  const [generatedRoadmap, setGeneratedRoadmap] = useState<RoadmapData | null>(null)
  const [genPrompt, setGenPrompt] = useState('')
  const [genStatus, setGenStatus] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null)
  const [saveStatus, setSaveStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  // Version history state
  const [versions, setVersions] = useState<RoadmapVersion[]>([])
  const [expandedVersionId, setExpandedVersionId] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)

  // Distribute tab state
  const [distRecipients, setDistRecipients] = useState('')
  const [distSubject, setDistSubject] = useState('')
  const [distMessage, setDistMessage] = useState('')
  const [distSelectedVersion, setDistSelectedVersion] = useState<string | null>(null)
  const [distributing, setDistributing] = useState(false)
  const [distResult, setDistResult] = useState<DistributionResult | null>(null)
  const [distArtifacts, setDistArtifacts] = useState<any[]>([])
  const [distStatus, setDistStatus] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null)

  // Active agent tracking
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Step timer ref
  const stepTimerRef = useRef<NodeJS.Timeout | null>(null)

  // Load versions from localStorage on mount
  useEffect(() => {
    setMounted(true)
    setVersions(loadVersions())
  }, [])

  // Derived data
  const displayVersions = showSampleData && versions.length === 0 ? SAMPLE_VERSIONS : versions
  const totalVersions = displayVersions.length
  const lastUpdated = totalVersions > 0 ? displayVersions[0]?.generated_at : null
  const pendingDistributions = displayVersions.filter(v => !v.distributed).length

  // ============================================================
  // Generate Roadmap
  // ============================================================

  const handleGenerate = useCallback(async () => {
    setGenerating(true)
    setGenStep(0)
    setGenStatus(null)
    setSaveStatus(null)
    setGeneratedRoadmap(null)
    setActiveAgentId(COORDINATOR_AGENT_ID)

    // Simulate step progress
    let step = 0
    stepTimerRef.current = setInterval(() => {
      step++
      if (step < GENERATION_STEPS.length) {
        setGenStep(step)
      }
    }, 3500)

    try {
      const prompt = genPrompt.trim()
        ? `Generate a roadmap update with the following context: ${genPrompt.trim()}`
        : 'Generate a comprehensive product roadmap update by collecting feedback from Teams, scanning Gmail threads, and reviewing Calendar events.'

      const result = await callAIAgent(prompt, COORDINATOR_AGENT_ID)

      if (stepTimerRef.current) clearInterval(stepTimerRef.current)
      setGenStep(GENERATION_STEPS.length)

      const data = parseAgentResponse(result)

      if (data) {
        const roadmap: RoadmapData = {
          executive_summary: data.executive_summary ?? '',
          features: Array.isArray(data.features) ? data.features : [],
          change_highlights: Array.isArray(data.change_highlights) ? data.change_highlights : [],
          timeline_context: data.timeline_context ?? '',
          version: data.version ?? 'v1.0.0',
          generated_at: data.generated_at ?? new Date().toISOString(),
        }
        setGeneratedRoadmap(roadmap)
        setGenStatus({ type: 'success', message: 'Roadmap generated successfully! Review the details below.' })
      } else {
        // Check if there is any text response
        const textResponse = result?.response?.message ?? result?.response?.result?.text ?? ''
        if (textResponse) {
          setGenStatus({ type: 'info', message: `Agent responded: ${typeof textResponse === 'string' ? textResponse.substring(0, 300) : 'Response received but could not be parsed into roadmap format.'}` })
        } else {
          setGenStatus({ type: 'error', message: result?.error ?? 'Failed to generate roadmap. Please try again.' })
        }
      }
    } catch (err) {
      if (stepTimerRef.current) clearInterval(stepTimerRef.current)
      setGenStatus({ type: 'error', message: 'An unexpected error occurred while generating the roadmap.' })
    } finally {
      setGenerating(false)
      setActiveAgentId(null)
    }
  }, [genPrompt])

  const handleApproveAndSave = useCallback(() => {
    if (!generatedRoadmap) return
    const newVersion: RoadmapVersion = {
      id: generateId(),
      version: generatedRoadmap.version,
      generated_at: generatedRoadmap.generated_at,
      approved_at: new Date().toISOString(),
      executive_summary: generatedRoadmap.executive_summary,
      features: generatedRoadmap.features,
      change_highlights: generatedRoadmap.change_highlights,
      timeline_context: generatedRoadmap.timeline_context,
      distributed: false,
    }
    const updated = [newVersion, ...versions]
    setVersions(updated)
    saveVersions(updated)
    setSaveStatus({ type: 'success', message: `Version ${newVersion.version} approved and saved to history.` })
  }, [generatedRoadmap, versions])

  // ============================================================
  // Distribute Roadmap
  // ============================================================

  const handleDistribute = useCallback(async () => {
    if (!distSelectedVersion || !distRecipients.trim()) {
      setDistStatus({ type: 'error', message: 'Please select a version and enter at least one recipient email.' })
      return
    }

    const selectedVer = displayVersions.find(v => v.id === distSelectedVersion)
    if (!selectedVer) {
      setDistStatus({ type: 'error', message: 'Selected version not found.' })
      return
    }

    setDistributing(true)
    setDistStatus(null)
    setDistResult(null)
    setDistArtifacts([])
    setActiveAgentId(DISTRIBUTION_AGENT_ID)

    try {
      const recipientList = distRecipients.split(',').map(e => e.trim()).filter(Boolean)
      const subject = distSubject.trim() || `Product Roadmap Update - ${selectedVer.version}`
      const coverMsg = distMessage.trim() ? `Cover message: ${distMessage.trim()}. ` : ''

      const agentMessage = `Send the product roadmap update (${selectedVer.version}) to the following recipients: ${recipientList.join(', ')}. Subject: ${subject}. ${coverMsg}Roadmap content - Executive Summary: ${selectedVer.executive_summary}. Features: ${Array.isArray(selectedVer.features) ? selectedVer.features.map(f => `${f.name} (${f.status}, ${f.priority}): ${f.description}`).join('; ') : 'None'}. Timeline: ${selectedVer.timeline_context ?? 'N/A'}.`

      const result = await callAIAgent(agentMessage, DISTRIBUTION_AGENT_ID)

      const data = parseAgentResponse(result)

      if (data) {
        const distData: DistributionResult = {
          status: data.status ?? 'unknown',
          recipients: Array.isArray(data.recipients) ? data.recipients : [],
          total_sent: data.total_sent ?? 0,
          sent_at: data.sent_at ?? new Date().toISOString(),
          version_distributed: data.version_distributed ?? selectedVer.version,
        }
        setDistResult(distData)

        // Check for artifact files at top level
        const artifacts = Array.isArray(result?.module_outputs?.artifact_files) ? result.module_outputs.artifact_files : []
        setDistArtifacts(artifacts)

        // Mark version as distributed
        const updatedVersions = versions.map(v =>
          v.id === distSelectedVersion ? { ...v, distributed: true, distributed_at: new Date().toISOString() } : v
        )
        setVersions(updatedVersions)
        saveVersions(updatedVersions)

        setDistStatus({ type: 'success', message: `Roadmap distributed successfully to ${distData.total_sent || recipientList.length} recipient(s).` })
      } else {
        const textResponse = result?.response?.message ?? result?.response?.result?.text ?? ''
        if (textResponse) {
          setDistStatus({ type: 'info', message: `Agent responded: ${typeof textResponse === 'string' ? textResponse.substring(0, 300) : 'Response received.'}` })
        } else {
          setDistStatus({ type: 'error', message: result?.error ?? 'Distribution failed. Please try again.' })
        }
      }
    } catch {
      setDistStatus({ type: 'error', message: 'An unexpected error occurred during distribution.' })
    } finally {
      setDistributing(false)
      setActiveAgentId(null)
    }
  }, [distSelectedVersion, distRecipients, distSubject, distMessage, displayVersions, versions])

  // ============================================================
  // Delete Version
  // ============================================================

  const handleDeleteVersion = useCallback((id: string) => {
    const updated = versions.filter(v => v.id !== id)
    setVersions(updated)
    saveVersions(updated)
    if (expandedVersionId === id) setExpandedVersionId(null)
    if (distSelectedVersion === id) setDistSelectedVersion(null)
  }, [versions, expandedVersionId, distSelectedVersion])

  // ============================================================
  // Tab Config
  // ============================================================

  const tabs: { key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: FiGrid },
    { key: 'generate', label: 'Generate', icon: FiZap },
    { key: 'history', label: 'History', icon: FiClock },
    { key: 'distribute', label: 'Distribute', icon: FiSend },
  ]

  if (!mounted) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950 flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    )
  }

  // ============================================================
  // Render
  // ============================================================

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950 text-gray-100">
        {/* ========== Header ========== */}
        <header className="border-b border-gray-800 bg-gray-900/80 backdrop-blur-sm sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-16">
              {/* Logo / Title */}
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
                  <FiMap className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h1 className="text-lg font-bold text-white leading-tight">Roadmap Autopilot</h1>
                  <p className="text-xs text-gray-500 leading-tight">AI-Powered Product Roadmap Management</p>
                </div>
              </div>

              {/* Sample Data Toggle */}
              <div className="flex items-center gap-2">
                <label className="text-xs text-gray-400 select-none cursor-pointer" htmlFor="sample-toggle">Sample Data</label>
                <button
                  id="sample-toggle"
                  role="switch"
                  aria-checked={showSampleData}
                  onClick={() => setShowSampleData(prev => !prev)}
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-900 ${showSampleData ? 'bg-blue-600' : 'bg-gray-700'}`}
                >
                  <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform duration-200 ${showSampleData ? 'translate-x-[18px]' : 'translate-x-[2px]'}`} />
                </button>
              </div>
            </div>

            {/* Navigation Tabs */}
            <nav className="flex gap-1 -mb-px">
              {tabs.map(tab => {
                const TabIcon = tab.icon
                const isActive = activeTab === tab.key
                return (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-all duration-200 ${isActive ? 'border-blue-500 text-blue-400' : 'border-transparent text-gray-500 hover:text-gray-300 hover:border-gray-700'}`}
                  >
                    <TabIcon className="w-4 h-4" />
                    {tab.label}
                  </button>
                )
              })}
            </nav>
          </div>
        </header>

        {/* ========== Main Content ========== */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* ========== DASHBOARD TAB ========== */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Welcome Card */}
              <div className="bg-gradient-to-r from-blue-600/20 via-indigo-600/10 to-purple-600/20 border border-blue-500/20 rounded-xl p-6">
                <h2 className="text-xl font-bold text-white mb-1">Welcome to Roadmap Autopilot</h2>
                <p className="text-gray-400 text-sm">Your AI-powered command center for product roadmap management. Generate, track, and distribute roadmap updates automatically.</p>
              </div>

              {/* Stats Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                      <FiLayers className="w-5 h-5 text-blue-400" />
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 uppercase tracking-wider">Total Versions</p>
                      <p className="text-2xl font-bold text-white">{totalVersions}</p>
                    </div>
                  </div>
                </div>
                <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                      <FiClock className="w-5 h-5 text-green-400" />
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 uppercase tracking-wider">Last Updated</p>
                      <p className="text-sm font-medium text-white">{lastUpdated ? formatDate(lastUpdated) : 'Never'}</p>
                    </div>
                  </div>
                </div>
                <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
                      <FiSend className="w-5 h-5 text-amber-400" />
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 uppercase tracking-wider">Pending Distributions</p>
                      <p className="text-2xl font-bold text-white">{pendingDistributions}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Quick Actions */}
              <div>
                <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">Quick Actions</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    onClick={() => setActiveTab('generate')}
                    className="flex items-center gap-3 bg-gray-800/60 hover:bg-gray-800 border border-gray-700/50 hover:border-blue-500/30 rounded-xl p-4 transition-all duration-200 text-left group"
                  >
                    <div className="w-10 h-10 rounded-lg bg-blue-500/10 group-hover:bg-blue-500/20 flex items-center justify-center transition-colors">
                      <FiZap className="w-5 h-5 text-blue-400" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white">Generate New Roadmap</p>
                      <p className="text-xs text-gray-500">Compile updates from all channels</p>
                    </div>
                  </button>

                  <button
                    onClick={() => setActiveTab('history')}
                    className="flex items-center gap-3 bg-gray-800/60 hover:bg-gray-800 border border-gray-700/50 hover:border-purple-500/30 rounded-xl p-4 transition-all duration-200 text-left group"
                  >
                    <div className="w-10 h-10 rounded-lg bg-purple-500/10 group-hover:bg-purple-500/20 flex items-center justify-center transition-colors">
                      <FiArchive className="w-5 h-5 text-purple-400" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white">View History</p>
                      <p className="text-xs text-gray-500">Browse all saved versions</p>
                    </div>
                  </button>

                  <button
                    onClick={() => setActiveTab('distribute')}
                    className="flex items-center gap-3 bg-gray-800/60 hover:bg-gray-800 border border-gray-700/50 hover:border-green-500/30 rounded-xl p-4 transition-all duration-200 text-left group"
                  >
                    <div className="w-10 h-10 rounded-lg bg-green-500/10 group-hover:bg-green-500/20 flex items-center justify-center transition-colors">
                      <FiSend className="w-5 h-5 text-green-400" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white">Distribute Latest</p>
                      <p className="text-xs text-gray-500">Send to stakeholders via email</p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Recent Activity */}
              <div>
                <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">Recent Activity</h3>
                <div className="bg-gray-800/40 border border-gray-700/50 rounded-xl divide-y divide-gray-700/50">
                  {displayVersions.length === 0 ? (
                    <div className="p-8 text-center">
                      <p className="text-gray-500 text-sm">No activity yet. Generate your first roadmap to get started.</p>
                    </div>
                  ) : (
                    displayVersions.slice(0, 5).map(ver => (
                      <div key={ver.id} className="flex items-center justify-between p-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center flex-shrink-0">
                            <FiHash className="w-4 h-4 text-blue-400" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-white truncate">{ver.version}</p>
                            <p className="text-xs text-gray-500">{formatDate(ver.generated_at)}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {ver.distributed ? (
                            <Badge className="bg-green-500/20 text-green-400 border-green-500/30">Distributed</Badge>
                          ) : (
                            <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30">Pending</Badge>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ========== GENERATE TAB ========== */}
          {activeTab === 'generate' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-white mb-1">Generate Roadmap Update</h2>
                <p className="text-sm text-gray-400">The AI coordinator will collect feedback from Teams, scan Gmail threads, review Calendar events, and compile a comprehensive roadmap update.</p>
              </div>

              {/* Context Prompt */}
              {!generating && !generatedRoadmap && (
                <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-6 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2" htmlFor="gen-prompt">
                      Additional Context (optional)
                    </label>
                    <textarea
                      id="gen-prompt"
                      value={genPrompt}
                      onChange={(e) => setGenPrompt(e.target.value)}
                      placeholder="e.g., Focus on Q2 deliverables, include feedback from last week's stakeholder meeting..."
                      rows={3}
                      className="w-full bg-gray-900/80 border border-gray-700 rounded-lg px-4 py-3 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                    />
                  </div>
                  <button
                    onClick={handleGenerate}
                    disabled={generating}
                    className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-medium text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-blue-500/20"
                  >
                    <FiZap className="w-4 h-4" />
                    Generate Roadmap Update
                  </button>
                </div>
              )}

              {/* Generation Progress */}
              {generating && (
                <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-8">
                  <div className="text-center mb-6">
                    <h3 className="text-lg font-semibold text-white mb-1">Generating Roadmap...</h3>
                    <p className="text-sm text-gray-400">The AI coordinator is working across multiple data sources.</p>
                  </div>
                  <GenerationProgress currentStep={genStep} />
                </div>
              )}

              {/* Status Messages */}
              {genStatus && <StatusMessage type={genStatus.type} message={genStatus.message} />}
              {saveStatus && <StatusMessage type={saveStatus.type} message={saveStatus.message} />}

              {/* Generated Roadmap Display */}
              {generatedRoadmap && (
                <div className="space-y-4">
                  {/* Action Bar */}
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      onClick={handleApproveAndSave}
                      className="flex items-center gap-2 px-5 py-2.5 bg-green-600 hover:bg-green-500 text-white rounded-lg font-medium text-sm transition-colors shadow-lg shadow-green-500/20"
                    >
                      <FiCheckCircle className="w-4 h-4" />
                      Approve and Save
                    </button>
                    <button
                      onClick={() => { setGeneratedRoadmap(null); setGenStatus(null); setSaveStatus(null); }}
                      className="flex items-center gap-2 px-5 py-2.5 bg-gray-700 hover:bg-gray-600 text-gray-200 rounded-lg font-medium text-sm transition-colors"
                    >
                      <FiRefreshCw className="w-4 h-4" />
                      Generate Another
                    </button>
                  </div>

                  {/* Version/Timestamp */}
                  <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                    <span className="flex items-center gap-1"><FiHash className="w-3 h-3" /> {generatedRoadmap.version}</span>
                    <span className="flex items-center gap-1"><FiClock className="w-3 h-3" /> {formatDate(generatedRoadmap.generated_at)}</span>
                  </div>

                  {/* Executive Summary */}
                  <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-6">
                    <div className="flex items-center gap-2 mb-3">
                      <FiTarget className="w-5 h-5 text-blue-400" />
                      <h3 className="text-base font-semibold text-white">Executive Summary</h3>
                    </div>
                    <div className="text-gray-300 text-sm leading-relaxed">
                      {renderMarkdown(generatedRoadmap.executive_summary)}
                    </div>
                  </div>

                  {/* Features Table */}
                  <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-6">
                    <div className="flex items-center gap-2 mb-4">
                      <FiLayers className="w-5 h-5 text-purple-400" />
                      <h3 className="text-base font-semibold text-white">Features ({Array.isArray(generatedRoadmap.features) ? generatedRoadmap.features.length : 0})</h3>
                    </div>
                    {Array.isArray(generatedRoadmap.features) && generatedRoadmap.features.length > 0 ? (
                      <div className="space-y-3">
                        {generatedRoadmap.features.map((feature, idx) => (
                          <FeatureCard key={idx} feature={feature} />
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-gray-500">No features available.</p>
                    )}
                  </div>

                  {/* Change Highlights */}
                  <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-6">
                    <div className="flex items-center gap-2 mb-4">
                      <FiActivity className="w-5 h-5 text-amber-400" />
                      <h3 className="text-base font-semibold text-white">Change Highlights ({Array.isArray(generatedRoadmap.change_highlights) ? generatedRoadmap.change_highlights.length : 0})</h3>
                    </div>
                    {Array.isArray(generatedRoadmap.change_highlights) && generatedRoadmap.change_highlights.length > 0 ? (
                      <div className="space-y-2">
                        {generatedRoadmap.change_highlights.map((ch, idx) => (
                          <div key={idx} className="flex items-start gap-3 p-3 bg-gray-900/50 rounded-lg border border-gray-700/30">
                            <Badge className={getChangeTypeColor(ch.change_type ?? '')}>{ch.change_type ?? 'Update'}</Badge>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm text-gray-300">{ch.description ?? ''}</p>
                              {ch.source && <p className="text-xs text-gray-500 mt-1">Source: {ch.source}</p>}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-gray-500">No change highlights available.</p>
                    )}
                  </div>

                  {/* Timeline Context */}
                  {generatedRoadmap.timeline_context && (
                    <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-6">
                      <div className="flex items-center gap-2 mb-3">
                        <FiTrendingUp className="w-5 h-5 text-green-400" />
                        <h3 className="text-base font-semibold text-white">Timeline Context</h3>
                      </div>
                      <div className="text-gray-300 text-sm leading-relaxed">
                        {renderMarkdown(generatedRoadmap.timeline_context)}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Empty state when no roadmap generated and not generating */}
              {!generating && !generatedRoadmap && !genStatus && (
                <div className="mt-4">
                  {showSampleData ? (
                    <RoadmapDisplay roadmap={SAMPLE_ROADMAP} />
                  ) : null}
                </div>
              )}
            </div>
          )}

          {/* ========== HISTORY TAB ========== */}
          {activeTab === 'history' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-white mb-1">Version History</h2>
                  <p className="text-sm text-gray-400">{displayVersions.length} saved version(s)</p>
                </div>
              </div>

              {displayVersions.length === 0 ? (
                <EmptyState
                  icon={FiArchive}
                  title="No Versions Saved"
                  description="Generate and approve a roadmap to see it here. Use the Generate tab to create your first roadmap."
                />
              ) : (
                <div className="space-y-3">
                  {displayVersions.map(ver => {
                    const isExpanded = expandedVersionId === ver.id
                    return (
                      <div key={ver.id} className="bg-gray-800/60 border border-gray-700/50 rounded-xl overflow-hidden">
                        {/* Header Row */}
                        <div
                          className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-800/80 transition-colors"
                          onClick={() => setExpandedVersionId(isExpanded ? null : ver.id)}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-lg bg-indigo-500/10 flex items-center justify-center flex-shrink-0">
                              <FiHash className="w-5 h-5 text-indigo-400" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-white">{ver.version}</span>
                                {ver.distributed ? (
                                  <Badge className="bg-green-500/20 text-green-400 border-green-500/30">Distributed</Badge>
                                ) : (
                                  <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30">Pending</Badge>
                                )}
                              </div>
                              <p className="text-xs text-gray-500 mt-0.5">Generated: {formatDate(ver.generated_at)} | Approved: {formatDate(ver.approved_at)}</p>
                              <p className="text-xs text-gray-400 mt-1 line-clamp-1">{ver.executive_summary}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                            {!ver.id.startsWith('sample') && (
                              <button
                                onClick={(e) => { e.stopPropagation(); handleDeleteVersion(ver.id); }}
                                className="p-2 text-gray-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                                title="Delete version"
                              >
                                <FiTrash2 className="w-4 h-4" />
                              </button>
                            )}
                            {isExpanded ? (
                              <FiChevronUp className="w-5 h-5 text-gray-400" />
                            ) : (
                              <FiChevronDown className="w-5 h-5 text-gray-400" />
                            )}
                          </div>
                        </div>

                        {/* Expanded Detail */}
                        {isExpanded && (
                          <div className="border-t border-gray-700/50 p-5 space-y-4">
                            {/* Executive Summary */}
                            <div>
                              <div className="flex items-center gap-2 mb-2">
                                <FiTarget className="w-4 h-4 text-blue-400" />
                                <h4 className="text-sm font-semibold text-gray-200">Executive Summary</h4>
                              </div>
                              <div className="text-sm text-gray-300 leading-relaxed">
                                {renderMarkdown(ver.executive_summary)}
                              </div>
                            </div>

                            {/* Features */}
                            {Array.isArray(ver.features) && ver.features.length > 0 && (
                              <div>
                                <div className="flex items-center gap-2 mb-2">
                                  <FiLayers className="w-4 h-4 text-purple-400" />
                                  <h4 className="text-sm font-semibold text-gray-200">Features ({ver.features.length})</h4>
                                </div>
                                <div className="space-y-2">
                                  {ver.features.map((f, idx) => (
                                    <FeatureCard key={idx} feature={f} compact />
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Change Highlights */}
                            {Array.isArray(ver.change_highlights) && ver.change_highlights.length > 0 && (
                              <div>
                                <div className="flex items-center gap-2 mb-2">
                                  <FiActivity className="w-4 h-4 text-amber-400" />
                                  <h4 className="text-sm font-semibold text-gray-200">Change Highlights</h4>
                                </div>
                                <div className="space-y-1.5">
                                  {ver.change_highlights.map((ch, idx) => (
                                    <div key={idx} className="flex items-start gap-2 text-sm">
                                      <Badge className={getChangeTypeColor(ch.change_type ?? '')}>{ch.change_type ?? 'Update'}</Badge>
                                      <span className="text-gray-400">{ch.description ?? ''}</span>
                                      {ch.source && <span className="text-gray-600 text-xs">({ch.source})</span>}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Timeline */}
                            {ver.timeline_context && (
                              <div>
                                <div className="flex items-center gap-2 mb-2">
                                  <FiTrendingUp className="w-4 h-4 text-green-400" />
                                  <h4 className="text-sm font-semibold text-gray-200">Timeline Context</h4>
                                </div>
                                <div className="text-sm text-gray-300">{renderMarkdown(ver.timeline_context)}</div>
                              </div>
                            )}

                            {ver.distributed && ver.distributed_at && (
                              <div className="pt-2 border-t border-gray-700/30 text-xs text-gray-500">
                                Distributed on {formatDate(ver.distributed_at)}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* ========== DISTRIBUTE TAB ========== */}
          {activeTab === 'distribute' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-white mb-1">Distribute Roadmap</h2>
                <p className="text-sm text-gray-400">Send a roadmap version to stakeholders via email. The distribution agent will format and deliver the update.</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Form */}
                <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-6 space-y-4">
                  <h3 className="text-base font-semibold text-white flex items-center gap-2">
                    <FiMail className="w-5 h-5 text-blue-400" />
                    Distribution Settings
                  </h3>

                  {/* Version Selector */}
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Select Roadmap Version *</label>
                    {displayVersions.length === 0 ? (
                      <p className="text-sm text-gray-500">No versions available. Generate and approve a roadmap first.</p>
                    ) : (
                      <select
                        value={distSelectedVersion ?? ''}
                        onChange={(e) => setDistSelectedVersion(e.target.value || null)}
                        className="w-full bg-gray-900/80 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none"
                      >
                        <option value="">-- Select a version --</option>
                        {displayVersions.map(v => (
                          <option key={v.id} value={v.id}>
                            {v.version} - {formatDate(v.generated_at)} {v.distributed ? '(Already distributed)' : ''}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {/* Recipient Email(s) */}
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2" htmlFor="dist-recipients">Recipient Email(s) *</label>
                    <input
                      id="dist-recipients"
                      type="text"
                      value={distRecipients}
                      onChange={(e) => setDistRecipients(e.target.value)}
                      placeholder="john@example.com, jane@example.com"
                      className="w-full bg-gray-900/80 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                    <p className="text-xs text-gray-500 mt-1">Separate multiple emails with commas</p>
                  </div>

                  {/* Subject */}
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2" htmlFor="dist-subject">Subject Line (optional)</label>
                    <input
                      id="dist-subject"
                      type="text"
                      value={distSubject}
                      onChange={(e) => setDistSubject(e.target.value)}
                      placeholder="Product Roadmap Update - Q2 2025"
                      className="w-full bg-gray-900/80 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  {/* Cover Message */}
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2" htmlFor="dist-message">Cover Message (optional)</label>
                    <textarea
                      id="dist-message"
                      value={distMessage}
                      onChange={(e) => setDistMessage(e.target.value)}
                      placeholder="Hi team, please find the latest roadmap update attached..."
                      rows={3}
                      className="w-full bg-gray-900/80 border border-gray-700 rounded-lg px-4 py-3 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                    />
                  </div>

                  {/* Send Button */}
                  <button
                    onClick={handleDistribute}
                    disabled={distributing || !distSelectedVersion || !distRecipients.trim()}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-green-600 hover:bg-green-500 disabled:bg-gray-700 disabled:text-gray-500 text-white rounded-lg font-medium text-sm transition-colors disabled:cursor-not-allowed shadow-lg shadow-green-500/20 disabled:shadow-none"
                  >
                    {distributing ? (
                      <>
                        <Spinner />
                        Sending...
                      </>
                    ) : (
                      <>
                        <FiSend className="w-4 h-4" />
                        Send to Stakeholders
                      </>
                    )}
                  </button>
                </div>

                {/* Results */}
                <div className="space-y-4">
                  {distStatus && <StatusMessage type={distStatus.type} message={distStatus.message} />}

                  {distResult && (
                    <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-6 space-y-4">
                      <h3 className="text-base font-semibold text-white flex items-center gap-2">
                        <FiCheckCircle className="w-5 h-5 text-green-400" />
                        Distribution Results
                      </h3>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-gray-900/50 rounded-lg p-3">
                          <p className="text-xs text-gray-500">Status</p>
                          <p className="text-sm font-medium text-white">{distResult.status ?? 'N/A'}</p>
                        </div>
                        <div className="bg-gray-900/50 rounded-lg p-3">
                          <p className="text-xs text-gray-500">Total Sent</p>
                          <p className="text-sm font-medium text-white">{distResult.total_sent ?? 0}</p>
                        </div>
                        <div className="bg-gray-900/50 rounded-lg p-3">
                          <p className="text-xs text-gray-500">Version</p>
                          <p className="text-sm font-medium text-white">{distResult.version_distributed ?? 'N/A'}</p>
                        </div>
                        <div className="bg-gray-900/50 rounded-lg p-3">
                          <p className="text-xs text-gray-500">Sent At</p>
                          <p className="text-sm font-medium text-white">{formatDate(distResult.sent_at)}</p>
                        </div>
                      </div>

                      {/* Recipients */}
                      {Array.isArray(distResult.recipients) && distResult.recipients.length > 0 && (
                        <div>
                          <h4 className="text-sm font-semibold text-gray-300 mb-2">Recipients</h4>
                          <div className="space-y-1.5">
                            {distResult.recipients.map((r, idx) => (
                              <div key={idx} className="flex items-center justify-between bg-gray-900/50 rounded-lg p-2.5 px-3">
                                <div className="flex items-center gap-2 min-w-0">
                                  <FiMail className="w-3.5 h-3.5 text-gray-500 flex-shrink-0" />
                                  <div className="min-w-0">
                                    <p className="text-sm text-white truncate">{r.name ?? r.email ?? 'Unknown'}</p>
                                    {r.name && r.email && <p className="text-xs text-gray-500 truncate">{r.email}</p>}
                                  </div>
                                </div>
                                <Badge className={r.delivery_status?.toLowerCase() === 'sent' || r.delivery_status?.toLowerCase() === 'delivered' ? 'bg-green-500/20 text-green-400 border-green-500/30' : 'bg-gray-500/20 text-gray-400 border-gray-500/30'}>
                                  {r.delivery_status ?? 'Unknown'}
                                </Badge>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Artifact Files */}
                  {distArtifacts.length > 0 && (
                    <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-6">
                      <h3 className="text-base font-semibold text-white flex items-center gap-2 mb-3">
                        <FiDownload className="w-5 h-5 text-blue-400" />
                        Generated Files
                      </h3>
                      <div className="space-y-2">
                        {distArtifacts.map((file: any, idx: number) => (
                          <a
                            key={idx}
                            href={file?.file_url ?? '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-3 p-3 bg-gray-900/50 rounded-lg border border-gray-700/30 hover:border-blue-500/30 transition-colors group"
                          >
                            <FiExternalLink className="w-4 h-4 text-gray-500 group-hover:text-blue-400 transition-colors" />
                            <div className="min-w-0">
                              <p className="text-sm text-white truncate">{file?.name ?? `File ${idx + 1}`}</p>
                              <p className="text-xs text-gray-500">{file?.format_type ?? 'Unknown format'}</p>
                            </div>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Empty state for results panel */}
                  {!distResult && !distStatus && (
                    <div className="bg-gray-800/40 border border-gray-700/30 border-dashed rounded-xl p-8 text-center">
                      <FiSend className="w-10 h-10 text-gray-700 mx-auto mb-3" />
                      <p className="text-sm text-gray-500">Distribution results will appear here after sending.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>

        {/* ========== Agent Status Footer ========== */}
        <footer className="fixed bottom-0 inset-x-0 bg-gray-900/95 backdrop-blur-sm border-t border-gray-800 z-40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1 text-xs text-gray-500">
                <FiInfo className="w-3 h-3" />
                <span>Powered by AI Agents</span>
              </div>
              <div className="flex items-center gap-4">
                {AGENTS.map(agent => {
                  const isActive = activeAgentId === agent.id
                  return (
                    <div key={agent.id} className="flex items-center gap-2" title={agent.purpose}>
                      <div className={`w-2 h-2 rounded-full ${isActive ? 'bg-green-400 animate-pulse' : 'bg-gray-600'}`} />
                      <span className={`text-xs ${isActive ? 'text-green-400 font-medium' : 'text-gray-500'}`}>
                        {agent.name}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </footer>

        {/* Bottom spacing for fixed footer */}
        <div className="h-12" />
      </div>
    </ErrorBoundary>
  )
}

// ============================================================
// Feature Card Component (defined above default export scope)
// ============================================================

function FeatureCard({ feature, compact }: { feature: Feature; compact?: boolean }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className={`bg-gray-900/50 border border-gray-700/30 rounded-lg ${compact ? 'p-3' : 'p-4'}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className={`font-medium text-white ${compact ? 'text-sm' : 'text-base'}`}>{feature.name ?? 'Unnamed Feature'}</span>
            <Badge className={getStatusColor(feature.status ?? '')}>{feature.status ?? 'Unknown'}</Badge>
            <Badge className={getPriorityColor(feature.priority ?? '')}>{feature.priority ?? 'N/A'}</Badge>
          </div>
          {feature.timeline && (
            <p className="text-xs text-gray-500 flex items-center gap-1 mb-1">
              <FiClock className="w-3 h-3" /> {feature.timeline}
            </p>
          )}
        </div>
        {(feature.description || feature.stakeholder_feedback) && (
          <button
            onClick={() => setExpanded(prev => !prev)}
            className="p-1 text-gray-500 hover:text-gray-300 transition-colors flex-shrink-0"
          >
            {expanded ? <FiChevronUp className="w-4 h-4" /> : <FiChevronDown className="w-4 h-4" />}
          </button>
        )}
      </div>
      {expanded && (
        <div className="mt-3 pt-3 border-t border-gray-700/30 space-y-2">
          {feature.description && (
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Description</p>
              <p className="text-sm text-gray-300">{feature.description}</p>
            </div>
          )}
          {feature.stakeholder_feedback && (
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Stakeholder Feedback</p>
              <p className="text-sm text-gray-300 italic">{feature.stakeholder_feedback}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ============================================================
// Roadmap Display (for sample data preview)
// ============================================================

function RoadmapDisplay({ roadmap }: { roadmap: RoadmapData }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-xs text-gray-500 mb-2">
        <FiEye className="w-3 h-3" />
        <span>Sample Data Preview</span>
      </div>

      {/* Executive Summary */}
      <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-3">
          <FiTarget className="w-5 h-5 text-blue-400" />
          <h3 className="text-base font-semibold text-white">Executive Summary</h3>
          <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30">{roadmap.version}</Badge>
        </div>
        <div className="text-gray-300 text-sm leading-relaxed">
          {renderMarkdown(roadmap.executive_summary)}
        </div>
      </div>

      {/* Features */}
      <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <FiLayers className="w-5 h-5 text-purple-400" />
          <h3 className="text-base font-semibold text-white">Features ({Array.isArray(roadmap.features) ? roadmap.features.length : 0})</h3>
        </div>
        <div className="space-y-3">
          {Array.isArray(roadmap.features) && roadmap.features.map((feature, idx) => (
            <FeatureCard key={idx} feature={feature} />
          ))}
        </div>
      </div>

      {/* Change Highlights */}
      <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <FiActivity className="w-5 h-5 text-amber-400" />
          <h3 className="text-base font-semibold text-white">Change Highlights</h3>
        </div>
        <div className="space-y-2">
          {Array.isArray(roadmap.change_highlights) && roadmap.change_highlights.map((ch, idx) => (
            <div key={idx} className="flex items-start gap-3 p-3 bg-gray-900/50 rounded-lg border border-gray-700/30">
              <Badge className={getChangeTypeColor(ch.change_type ?? '')}>{ch.change_type ?? 'Update'}</Badge>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-gray-300">{ch.description ?? ''}</p>
                {ch.source && <p className="text-xs text-gray-500 mt-1">Source: {ch.source}</p>}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Timeline Context */}
      {roadmap.timeline_context && (
        <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-3">
            <FiTrendingUp className="w-5 h-5 text-green-400" />
            <h3 className="text-base font-semibold text-white">Timeline Context</h3>
          </div>
          <div className="text-gray-300 text-sm leading-relaxed">
            {renderMarkdown(roadmap.timeline_context)}
          </div>
        </div>
      )}
    </div>
  )
}
