import { BlogPostEditor } from '@/components/blog/BlogPostEditor';
import { ProtectedRoute } from '@/components/ui/ProtectedRoute';

export default function NewBlogPostPage() {
  return <ProtectedRoute><div className="container mx-auto px-4 py-10"><BlogPostEditor /></div></ProtectedRoute>;
}
