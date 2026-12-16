import PostEditor from "@/components/blogadmin/PostEditor";

export default async function EditBlogPostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PostEditor postId={id} />;
}
