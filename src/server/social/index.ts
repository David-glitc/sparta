import { getDb } from "@/server/db";
import { type CommentsDao, newCommentsDao } from "./dao/comments";
import { type NewsletterDao, newNewsletterDao } from "./dao/newsletter";
import { type OnboardingDao, newOnboardingDao } from "./dao/onboarding";
import { type OrdersDao, newOrdersDao } from "./dao/orders";
import { type PostsDao, newPostsDao } from "./dao/posts";
import { type ProfilesDao, newProfilesDao } from "./dao/profiles";
import { type TipsDao, newTipsDao } from "./dao/tips";

export interface SocialDaos {
  orders: OrdersDao;
  posts: PostsDao;
  comments: CommentsDao;
  tips: TipsDao;
  newsletter: NewsletterDao;
  onboarding: OnboardingDao;
  profiles: ProfilesDao;
}

// The single wiring point for the social tables. Null when no database is configured.
export function socialDaos(): SocialDaos | null {
  const db = getDb();
  if (!db) return null;

  return {
    orders: newOrdersDao(db),
    posts: newPostsDao(db),
    comments: newCommentsDao(db),
    tips: newTipsDao(db),
    newsletter: newNewsletterDao(db),
    onboarding: newOnboardingDao(db),
    profiles: newProfilesDao(db),
  };
}
