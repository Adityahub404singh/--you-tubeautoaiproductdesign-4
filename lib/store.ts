"use client"

export interface User {
  id: string
  email: string
  name: string
  phone: string
  role: "user" | "admin"
  plan: "free" | "pro" | "agency"
  createdAt: string
  hasCompletedSetup: boolean
  freeVideosUsed: number // How many free videos used (max 10)
  paidVideoCredits: number // Paid video credits purchased
  totalSpent: number // Total amount spent on videos
  youtubeMonetized: boolean // Is channel monetized
  youtubeEarnings: number // Total YouTube earnings
  youtubeShareOwed: number // 10% owed to platform
  lastActive: string
}

// Helper getters for computed properties
export function getFreeVideosRemaining(user: User): number {
  return Math.max(0, 10 - user.freeVideosUsed)
}

export function getVideosUsed(user: User): number {
  return user.freeVideosUsed
}

export interface Channel {
  id: string
  userId: string
  name: string
  subscribers: number
  category: string
  language: string
  voice: string
  defaultTags: string
  privacy: "public" | "unlisted"
  uploadTime: string
  contentStrategy: string
  isActive: boolean
}

export interface Video {
  id: string
  channelId: string
  title: string
  status: "pending-approval" | "approved" | "rejected" | "user-approved" | "uploading" | "live" | "failed"
  riskLevel: "low" | "high" // Added risk level for queue sorting
  scheduledDate: string
  views: number
  likes: number
  comments: number
  thumbnail: string
  topic: string
  subCategory?: string
  description?: string // AI generated description
  tags?: string[] // AI generated search tags
  hashtags?: string[] // Topic and category hashtags for platform captions
  instagramUrl?: string
  instagramMediaId?: string
  instagramStatus?: string
  youtubeStatus?: string
  aiScore: number
  adminApproved: boolean // Admin approval status
  adminApprovedBy?: string
  adminApprovedAt?: string
  userApproved: boolean // User approval status
  userApprovedAt?: string
  cost: number
  isFree: boolean // Track if this was a free video
  videoFileId?: string // IndexedDB key for stored video file
  audioUrl?: string // ElevenLabs/TTS generated audio URL
  thumbnailUrl?: string // Generated thumbnail URL
  videoUrl?: string // Local assembled video file URL
  cloudUrl?: string // Public Cloudinary URL for publishing and remote playback
  script?: string // AI generated script
  hook?: string // Video hook
  videoType?: "shorts" | "long" | "slide" // Video type
  renderProvider?: string
  voiceProvider?: string
  videoDurationSeconds?: number
  assetProvenance?: Array<Record<string, string | number | boolean | null | undefined>>
  qualityReport?: { ready: boolean; checks: Array<Record<string, unknown>>; failedChecks: string[] }
  musicInfo?: { applied: boolean; reason?: string; provenance?: Record<string, unknown> | null }
  scheduledTime?: string // YouTube scheduled upload time
  youtubeUrl?: string // YouTube video URL after upload
  youtubeVideoId?: string // YouTube video ID
  uploadedAt?: string // Upload timestamp
  uploadError?: string // Upload error message
  youtubeAccessToken?: string // User's YouTube access token (stored encrypted in real app)
  youtubeRefreshToken?: string // User's YouTube refresh token
  createdAt: string
}

export interface Payment {
  id: string
  userId: string
  type: "video" | "youtube-share"
  amount: number
  videoId?: string
  createdAt: string
  status: "pending" | "completed" | "failed"
}

class Store {
  private static instance: Store

  private constructor() {
    if (typeof window !== "undefined") {
      this.initializeData()
    }
  }

  static getInstance(): Store {
    if (!Store.instance) {
      Store.instance = new Store()
    }
    return Store.instance
  }

  private initializeData() {
    const users = this.getUsers()
    const adminExists = users.some((u) => u.email === "singhaditya4560@gmail.com")

    if (!adminExists) {
      const adminUser: User = {
        id: "admin-001",
        email: "singhaditya4560@gmail.com",
        name: "Aditya Singh",
        phone: "+91 7068003894",
        role: "admin",
        plan: "agency",
        createdAt: new Date().toISOString(),
        hasCompletedSetup: true,
        freeVideosUsed: 0,
        paidVideoCredits: 0,
        totalSpent: 0,
        youtubeMonetized: true,
        youtubeEarnings: 0,
        youtubeShareOwed: 0,
        lastActive: new Date().toISOString(),
      }
      users.push(adminUser)
      localStorage.setItem("users", JSON.stringify(users))
    }
  }

  // User methods
  getUsers(): User[] {
    if (typeof window === "undefined") return []
    const data = localStorage.getItem("users")
    if (!data) return []
    try {
      const parsed: unknown = JSON.parse(data)
      return Array.isArray(parsed) ? (parsed as User[]) : []
    } catch {
      console.error("Could not parse localStorage users")
      return []
    }
  }

  getUserByEmail(email: string): User | null {
    if (typeof window === "undefined" || !email?.trim()) return null

    const normalizedEmail = email.trim().toLowerCase()
    return (
      this.getUsers().find(
        (u) => u.email?.trim().toLowerCase() === normalizedEmail
      ) || null
    )
  }

  /**
   * Repairs legacy channels only when there is exactly one non-admin local user.
   * The seeded admin profile is ignored. If multiple real users exist, this method
   * deliberately does nothing to avoid assigning one user's channels to another.
   */
  repairOrphanedChannelsForSingleUser(userId: string): void {
    if (typeof window === "undefined" || !userId) return

    const users = this.getUsers()
    const nonAdminUsers = users.filter((u) => u.role !== "admin")

    // Only auto-repair when the browser has one real user profile and it matches.
    if (nonAdminUsers.length !== 1 || nonAdminUsers[0].id !== userId) return

    const channels = this.getChannels()
    const knownUserIds = new Set(users.map((u) => u.id))
    let changed = false

    const repairedChannels = channels.map((channel) => {
      // Reassign only orphaned channel records, never channels owned by a known user.
      if (!channel.userId || !knownUserIds.has(channel.userId)) {
        changed = true
        return { ...channel, userId }
      }
      return channel
    })

    if (changed) {
      localStorage.setItem("channels", JSON.stringify(repairedChannels))
    }
  }

  createUser(
    user: Omit<
      User,
      | "id"
      | "createdAt"
      | "freeVideosUsed"
      | "paidVideoCredits"
      | "totalSpent"
      | "youtubeMonetized"
      | "youtubeEarnings"
      | "youtubeShareOwed"
      | "lastActive"
    >,
  ): User {
    const users = this.getUsers()
    const newUser: User = {
      ...user,
      id: `user-${Date.now()}`,
      createdAt: new Date().toISOString(),
      freeVideosUsed: 0, // Starts at 0, can use up to 1
      paidVideoCredits: 0,
      totalSpent: 0,
      youtubeMonetized: false,
      youtubeEarnings: 0,
      youtubeShareOwed: 0,
      lastActive: new Date().toISOString(),
    }
    users.push(newUser)
    localStorage.setItem("users", JSON.stringify(users))
    return newUser
  }

  updateUser(userId: string, updates: Partial<User>): void {
    const users = this.getUsers()
    const index = users.findIndex((u) => u.id === userId)
    if (index !== -1) {
      users[index] = { ...users[index], ...updates }
      localStorage.setItem("users", JSON.stringify(users))
    }
  }

  getUserById(userId: string): User | null {
    return this.getUsers().find((u) => u.id === userId) || null
  }

  // Channel methods
  getChannels(userId?: string): Channel[] {
    if (typeof window === "undefined") return []
    const data = localStorage.getItem("channels")
    if (!data) return []
    try {
      const parsed: unknown = JSON.parse(data)
      const channels = Array.isArray(parsed) ? (parsed as Channel[]) : []
      return userId ? channels.filter((c) => c.userId === userId) : channels
    } catch {
      console.error("Could not parse localStorage channels")
      return []
    }
  }

  createChannel(channel: Omit<Channel, "id">): Channel {
    const channels = this.getChannels()
    const newChannel: Channel = {
      ...channel,
      id: `channel-${Date.now()}`,
    }
    channels.push(newChannel)
    localStorage.setItem("channels", JSON.stringify(channels))
    return newChannel
  }

  updateChannel(channelId: string, updates: Partial<Channel>): void {
    const channels = this.getChannels()
    const index = channels.findIndex((c) => c.id === channelId)
    if (index !== -1) {
      channels[index] = { ...channels[index], ...updates }
      localStorage.setItem("channels", JSON.stringify(channels))
    }
  }

  deleteChannel(channelId: string): void {
    const channels = this.getChannels()
    const filtered = channels.filter((c) => c.id !== channelId)
    localStorage.setItem("channels", JSON.stringify(filtered))
  }

  // Video methods
  getVideos(channelId?: string): Video[] {
    if (typeof window === "undefined") return []
    const data = localStorage.getItem("videos")
    if (!data) return []
    try {
      const parsed: unknown = JSON.parse(data)
      const videos = Array.isArray(parsed) ? (parsed as Video[]) : []
      return channelId ? videos.filter((v) => v.channelId === channelId) : videos
    } catch {
      console.error("Could not parse localStorage videos")
      return []
    }
  }

  canCreateVideo(userId: string): { allowed: boolean; reason?: string } {
    const user = this.getUserById(userId)
    if (!user) return { allowed: false, reason: "User not found" }

    // Admin always allowed
    if (user.role === "admin") return { allowed: true }

    // Check if user has free videos remaining
    if (user.freeVideosUsed < 10) return { allowed: true }

    // Check if user has paid credits
    if (user.paidVideoCredits > 0) return { allowed: true }

    return { allowed: false, reason: "No free videos or credits remaining. Please upgrade." }
  }

  calculateRiskLevel(niche: string): "low" | "high" {
    const highRiskNiches = ["news", "politics", "finance", "make money online", "cryptocurrency", "health", "medical"]
    const lowercaseNiche = niche.toLowerCase()
    return highRiskNiches.some((risk) => lowercaseNiche.includes(risk)) ? "high" : "low"
  }

  createVideo(
    video: Omit<
      Video,
      "id" | "aiScore" | "adminApproved" | "userApproved" | "cost" | "isFree" | "riskLevel" | "createdAt"
    >,
  ): Video {
    const videos = this.getVideos()
    const channel = this.getChannels().find((c) => c.id === video.channelId)
    if (!channel) throw new Error("Channel not found")

    const user = this.getUserById(channel.userId)
    if (!user) throw new Error("User not found")

    const canCreate = this.canCreateVideo(user.id)
    if (!canCreate.allowed) {
      throw new Error(canCreate.reason)
    }

    const isAdmin = user.role === "admin"
    const isFree = isAdmin || user.freeVideosUsed < 10
    const cost = isFree ? 0 : 0.16

    const riskLevel = this.calculateRiskLevel(channel.category)

    const newVideo: Video = {
      ...video,
      id: `video-${Date.now()}`,
      aiScore: Math.floor(Math.random() * 30) + 70,
      // Every generated video enters the review queue. Admin-owned videos
      // are free, but they still require an explicit approval action.
      adminApproved: false,
      adminApprovedBy: undefined,
      adminApprovedAt: undefined,
      userApproved: false,
      cost,
      isFree,
      riskLevel,
      createdAt: new Date().toISOString(),
    }
    videos.push(newVideo)
    localStorage.setItem("videos", JSON.stringify(videos))

    // Admin videos are free, don't deduct
    if (!isAdmin) {
      if (isFree) {
        this.updateUser(user.id, {
          freeVideosUsed: user.freeVideosUsed + 1,
        })
      } else {
        this.updateUser(user.id, {
          paidVideoCredits: user.paidVideoCredits - 1,
          totalSpent: user.totalSpent + 0.2,
        })
      }
    }

    return newVideo
  }

  deleteVideo(videoId: string): void {
    const videos = this.getVideos().filter((v) => v.id !== videoId)
    localStorage.setItem("videos", JSON.stringify(videos))
  }

  updateVideo(videoId: string, updates: Partial<Video>): void {
    const videos = this.getVideos()
    const index = videos.findIndex((v) => v.id === videoId)
    if (index !== -1) {
      videos[index] = { ...videos[index], ...updates }
      localStorage.setItem("videos", JSON.stringify(videos))
    }
  }

  // Generate 30-day schedule
  generate30DaySchedule(channelId: string, contentStrategy: string): Video[] {
    const topics = this.generateTopics(contentStrategy, 30)
    const videos: Video[] = []
    const channel = this.getChannels().find((c) => c.id === channelId)
    if (!channel) return []

    const user = this.getUserById(channel.userId)
    if (!user) throw new Error("User not found")

    const canCreate = this.canCreateVideo(user.id)
    if (!canCreate.allowed) {
      throw new Error(canCreate.reason)
    }

    const riskLevel = this.calculateRiskLevel(channel.category)

    for (let i = 0; i < 30; i++) {
      const isFree = user.freeVideosUsed < 10
      const cost = isFree ? 0 : 0.16

      const video: Video = {
        id: `video-${Date.now()}-${i}`,
        channelId,
        title: topics[i],
        status: i === 0 ? "pending-approval" : "pending-approval",
        scheduledDate: new Date(Date.now() + i * 24 * 60 * 60 * 1000).toISOString(),
        views: 0,
        likes: 0,
        comments: 0,
        thumbnail: `/characters/brain.png`,
        topic: topics[i],
        aiScore: Math.floor(Math.random() * 30) + 70,
        adminApproved: false,
        userApproved: false,
        cost,
        isFree,
        riskLevel,
        createdAt: new Date().toISOString(),
      }
      videos.push(video)
    }

    const existingVideos = this.getVideos()
    localStorage.setItem("videos", JSON.stringify([...existingVideos, ...videos]))

    // Update user video count
    const freeVideosRemaining = Math.max(0, 10 - user.freeVideosUsed)
    const freeVideosToUse = Math.min(30, freeVideosRemaining)
    const paidVideos = 30 - freeVideosToUse
    this.updateUser(user.id, {
      freeVideosUsed: user.freeVideosUsed + freeVideosToUse,
      paidVideoCredits: user.paidVideoCredits - paidVideos,
      totalSpent: user.totalSpent + paidVideos * 0.2,
    })

    return videos
  }

  private generateTopics(strategy: string, count: number): string[] {
    const topics = [
      "Top 5 AI Tools 2026 Hindi",
      "ChatGPT Hindi Tutorial",
      "Best Laptops Under 50K",
      "AI Image Generation Guide",
      "YouTube Growth Tips",
      "Tech News This Week",
      "Smartphone Buying Guide",
      "Internet Safety Tips",
      "Future of AI Technology",
      "Free Online Tools",
      "Productivity Apps Review",
      "Gaming PC Build Guide",
      "Photo Editing Tutorial",
      "Best Budget Gadgets",
      "AI Voice Generator",
      "WhatsApp Hidden Features",
      "Instagram Growth Hacks",
      "Tech Career Guide",
      "Best Free Software",
      "Online Money Making",
      "Video Editing Tutorial",
      "AI Music Generator",
      "Best Tech Under 1000",
      "Coding for Beginners",
      "AI Art Tutorial",
      "Tech Myths Busted",
      "Smart Home Setup",
      "Best Apps 2026",
      "Digital Marketing Tips",
      "AI Business Tools",
    ]

    return topics.slice(0, count).map((topic) => `${topic} | ${strategy}`)
  }

  adminApproveVideo(videoId: string, adminId: string): void {
    const videos = this.getVideos()
    const index = videos.findIndex((v) => v.id === videoId)
    if (index !== -1) {
      videos[index] = {
        ...videos[index],
        adminApproved: true,
        adminApprovedBy: adminId,
        adminApprovedAt: new Date().toISOString(),
        status: "approved",
      }
      localStorage.setItem("videos", JSON.stringify(videos))
    }
  }

  adminRejectVideo(videoId: string): void {
    const videos = this.getVideos()
    const video = videos.find((v) => v.id === videoId)
    if (!video) return

    const index = videos.findIndex((v) => v.id === videoId)
    if (index !== -1) {
      videos[index] = {
        ...videos[index],
        status: "rejected",
      }
      localStorage.setItem("videos", JSON.stringify(videos))

      const channel = this.getChannels().find((c) => c.id === video.channelId)
      if (channel) {
        const user = this.getUserById(channel.userId)
        if (user) {
          if (video.isFree) {
            this.updateUser(user.id, {
              freeVideosUsed: Math.max(0, user.freeVideosUsed - 1),
            })
          } else {
            this.updateUser(user.id, {
              paidVideoCredits: user.paidVideoCredits + 1,
            })
          }
        }
      }
    }
  }

  userApproveVideo(videoId: string): void {
    const videos = this.getVideos()
    const index = videos.findIndex((v) => v.id === videoId)
    if (index !== -1) {
      videos[index] = {
        ...videos[index],
        userApproved: true,
        userApprovedAt: new Date().toISOString(),
        status: "user-approved",
      }
      localStorage.setItem("videos", JSON.stringify(videos))
    }
  }

  getVideosByRiskLevel(riskLevel: "low" | "high"): Video[] {
    return this.getVideos().filter((v) => v.riskLevel === riskLevel && v.status === "pending-approval")
  }

  bulkApproveVideos(videoIds: string[], adminId: string): void {
    const videos = this.getVideos()
    videoIds.forEach((videoId) => {
      const index = videos.findIndex((v) => v.id === videoId)
      if (index !== -1) {
        videos[index] = {
          ...videos[index],
          adminApproved: true,
          adminApprovedBy: adminId,
          adminApprovedAt: new Date().toISOString(),
          status: "approved",
        }
      }
    })
    localStorage.setItem("videos", JSON.stringify(videos))
  }

  addVideoCredits(userId: string, credits: number, amount: number): void {
    const user = this.getUserById(userId)
    if (user) {
      this.updateUser(userId, {
        paidVideoCredits: user.paidVideoCredits + credits,
        totalSpent: user.totalSpent + amount,
      })
    }
  }

  // Admin methods
  getAdminStats() {
    const users = this.getUsers()
    const videos = this.getVideos()
    const totalUsers = users.filter((u) => u.role !== "admin").length
    const activeToday = users.filter((u) => {
      const lastActive = new Date(u.lastActive)
      const today = new Date()
      return lastActive.toDateString() === today.toDateString()
    }).length

    const pendingApprovals = videos.filter((v) => v.status === "pending-approval").length
    const lowRiskPending = videos.filter((v) => v.status === "pending-approval" && v.riskLevel === "low").length
    const highRiskPending = videos.filter((v) => v.status === "pending-approval" && v.riskLevel === "high").length
    const totalVideos = videos.length

    const videoRevenue = users.reduce((sum, u) => sum + u.totalSpent, 0)
    const youtubeRevenue = users.reduce((sum, u) => sum + u.youtubeShareOwed, 0)

    return {
      totalUsers,
      activeToday,
      pendingApprovals,
      lowRiskPending,
      highRiskPending,
      totalVideos,
      videoRevenue,
      youtubeRevenue,
      totalRevenue: videoRevenue + youtubeRevenue,
    }
  }
}

// IndexedDB helpers for storing video files
export async function saveVideoToIndexedDB(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("YouTubeAutoVideos", 1)
    
    request.onerror = () => reject(request.error)
    
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result
      if (!db.objectStoreNames.contains("videos")) {
        db.createObjectStore("videos", { keyPath: "id" })
      }
    }
    
    request.onsuccess = (event) => {
      const db = (event.target as IDBOpenDBRequest).result
      const videoId = `video-file-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
      const transaction = db.transaction(["videos"], "readwrite")
      const store = transaction.objectStore("videos")
      
      const videoData = {
        id: videoId,
        file: file,
        name: file.name,
        size: file.size,
        type: file.type,
        createdAt: new Date().toISOString()
      }
      
      const putRequest = store.put(videoData)
      putRequest.onsuccess = () => resolve(videoId)
      putRequest.onerror = () => reject(putRequest.error)
    }
  })
}

export async function getVideoFromIndexedDB(videoFileId: string): Promise<File | null> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("YouTubeAutoVideos", 1)
    
    request.onerror = () => reject(request.error)
    
    request.onsuccess = (event) => {
      const db = (event.target as IDBOpenDBRequest).result
      const transaction = db.transaction(["videos"], "readonly")
      const store = transaction.objectStore("videos")
      
      const getRequest = store.get(videoFileId)
      getRequest.onsuccess = () => {
        const data = getRequest.result
        if (data) {
          resolve(new File([data.file], data.name, { type: data.type }))
        } else {
          resolve(null)
        }
      }
      getRequest.onerror = () => reject(getRequest.error)
    }
  })
}

export async function deleteVideoFromIndexedDB(videoFileId: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("YouTubeAutoVideos", 1)
    
    request.onerror = () => reject(request.error)
    
    request.onsuccess = (event) => {
      const db = (event.target as IDBOpenDBRequest).result
      const transaction = db.transaction(["videos"], "readwrite")
      const store = transaction.objectStore("videos")
      
      const deleteRequest = store.delete(videoFileId)
      deleteRequest.onsuccess = () => resolve()
      deleteRequest.onerror = () => reject(deleteRequest.error)
    }
  })
}

export const store = typeof window !== "undefined" ? Store.getInstance() : null

// Notification system for video updates
export interface Notification {
  id: string
  userId: string
  type: "video-live" | "video-failed" | "video-approved" | "video-rejected"
  title: string
  message: string
  videoId?: string
  youtubeUrl?: string
  read: boolean
  createdAt: string
}

export function addNotification(notification: Omit<Notification, "id" | "read" | "createdAt">): void {
  if (typeof window === "undefined") return
  
  const notifications = getNotifications(notification.userId)
  const newNotification: Notification = {
    ...notification,
    id: `notif-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    read: false,
    createdAt: new Date().toISOString(),
  }
  
  notifications.unshift(newNotification) // Add to beginning
  localStorage.setItem(`notifications_${notification.userId}`, JSON.stringify(notifications.slice(0, 50))) // Keep last 50
  
  // Show browser notification if permitted (with proper type check)
  if (typeof Notification !== "undefined" && Notification.permission === "granted") {
    try {
      new Notification("YouTubeAuto.ai", {
        body: newNotification.message,
        icon: "/favicon.ico",
      })
    } catch (e) {
      console.warn("Browser notification failed:", e)
    }
  }
}

export function getNotifications(userId: string): Notification[] {
  if (typeof window === "undefined") return []
  const data = localStorage.getItem(`notifications_${userId}`)
  return data ? JSON.parse(data) : []
}

export function markNotificationRead(userId: string, notificationId: string): void {
  if (typeof window === "undefined") return
  const notifications = getNotifications(userId)
  const index = notifications.findIndex(n => n.id === notificationId)
  if (index !== -1) {
    notifications[index].read = true
    localStorage.setItem(`notifications_${userId}`, JSON.stringify(notifications))
  }
}

export function markAllNotificationsRead(userId: string): void {
  if (typeof window === "undefined") return
  const notifications = getNotifications(userId)
  notifications.forEach(n => n.read = true)
  localStorage.setItem(`notifications_${userId}`, JSON.stringify(notifications))
}

export function getUnreadNotificationCount(userId: string): number {
  return getNotifications(userId).filter(n => !n.read).length
}

export function requestBrowserNotificationPermission(): void {
  if (typeof window !== "undefined" && typeof Notification !== "undefined" && Notification.permission === "default") {
    Notification.requestPermission()
  }
}

