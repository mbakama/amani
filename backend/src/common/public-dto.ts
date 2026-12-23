import { User } from '../users/entities/user.entity';
import { Work } from '../works/entities/work.entity';

export function publicArtist(user: User) {
  return {
    id: user.id,
    fullName: user.fullName,
    role: user.role,
    city: user.city,
    discipline: user.discipline,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    verificationStatus: user.verificationStatus,
    createdAt: user.createdAt,
  };
}

export function publicWork(work: Work) {
  return {
    id: work.id,
    type: work.type,
    title: work.title,
    style: work.style,
    city: work.city,
    sourceType: work.sourceType,
    fileUrl: work.fileUrl,
    externalUrl: work.externalUrl,
    textContent: work.textContent,
    durationSeconds: work.durationSeconds,
    playCount: work.playCount,
    isFeatured: work.isFeatured,
    moderationStatus: work.moderationStatus,
    createdAt: work.createdAt,
    ...(work.artist ? { artist: publicArtist(work.artist) } : {}),
  };
}
