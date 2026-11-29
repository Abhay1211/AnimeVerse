import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "s4.anilist.co",
      },
      {
        protocol: "https",
        hostname: "image.tmdb.org",
      },
      {
        protocol: "https",
        hostname: "artworks.thetvdb.com",
      },
      {
        protocol: "https",
        hostname: "thetvdb.com",
      },
      {
        protocol: "https",
        hostname: "cdn.myanimelist.net",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "**.crunchyroll.com",
      },
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
      },
    ],
  },
  async redirects() {
    return [
      // The old catalogue lives at /browse now.
      {
        source: "/anime/browse",
        destination: "/browse",
        permanent: false,
      },
      // Saved / Favorites / Continue Watching are unified into /library.
      // Data (the saved/favorites/watch-progress collections) is unchanged;
      // only the routes collapse.
      { source: "/saved", destination: "/library", permanent: false },
      { source: "/favorites", destination: "/library", permanent: false },
      {
        source: "/continue-watching",
        destination: "/library?filter=watching",
        permanent: false,
      },
      // Recently viewed redirects to the profile recently watched tab.
      {
        source: "/recently-viewed",
        destination: "/profile/recently-watched",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
