
export interface YouTubeChannel {
  id: string
  title: string
  description: string
  customUrl: string
  thumbnailUrl: string
  subscriberCount: string
  videoCount: string
  viewCount: string
}

export class YouTubeAuth {
  private static instance: YouTubeAuth
  private accessToken: string | null = null

  private constructor() {
    // OAuth tokens are server managed and must not be persisted in browser storage.
  }

  static getInstance(): YouTubeAuth {
    if (!YouTubeAuth.instance) {
      YouTubeAuth.instance = new YouTubeAuth()
    }
    return YouTubeAuth.instance
  }

  // SERVER-SIDE OAuth use karo (refresh token milega)
  initiateAuth(): void {
    window.location.href = "/api/auth/youtube?action=connect"
  }

  // Cookie se token lo (server ne set kiya hai)
  async getTokenFromServer(): Promise<string | null> {
    try {
      const res = await fetch("/api/youtube/status")
      const data = await res.json()
      if (data.connected) return "server-managed"
      return null
    } catch { return null }
  }

  handleCallback(hash: string): boolean {
    void hash;
    return false
  }

  async getUserChannels(): Promise<YouTubeChannel[]> {
    try {
      // Server-side token use karo
      const res = await fetch("/api/youtube/status")
      const data = await res.json()

      if (!data.connected) {
        throw new Error("YouTube connected nahi hai. Pehle connect karo.")
      }

      if (!data.hasChannel) {
        throw new Error("Koi YouTube channel nahi mila.")
      }

      // Channel data return karo
      return [{
        id: data.channel.id,
        title: data.channel.name,
        description: "",
        customUrl: "",
        thumbnailUrl: data.channel.thumbnail || "",
        subscriberCount: data.channel.subscribers || "0",
        videoCount: data.channel.totalVideos || "0",
        viewCount: "0",
      }]
    } catch { throw new Error("Unable to read YouTube channel status.") }
  }

  async uploadVideo(
    videoBlob: Blob,
    metadata: {
      title: string
      description: string
      tags: string[]
      categoryId?: string
      privacyStatus: "public" | "private" | "unlisted"
    },
  ): Promise<{ videoId: string; url: string }> {
    void videoBlob;
    void metadata;
    throw new Error("Client blob uploads are not supported. Upload a reviewed video stored on the server.")
  }

  isAuthenticated(): boolean {
    return false
  }

  logout(): void {
    this.accessToken = null
  }
}

export const youtubeAuth = typeof window !== "undefined" ? YouTubeAuth.getInstance() : null
