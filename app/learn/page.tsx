import type { Metadata } from 'next'
import CourseCard from '@/components/learn/CourseCard'
import { getAllCourses } from '@/lib/learn'

export const metadata: Metadata = {
  title: 'Learning Paths',
  description:
    'Structured technical learning paths across networking, cybersecurity, cloud, AI/LLMs, programming, and systems.',
}

export const revalidate = 3600

export default async function LearnPage() {
  const courses = await getAllCourses()
  const domains = new Map<string, Map<string, typeof courses>>()
  const otherCourses = courses.filter(course => !course.meta.hierarchy)

  for (const course of courses) {
    const hierarchy = course.meta.hierarchy
    if (!hierarchy) continue
    if (!domains.has(hierarchy.domain)) domains.set(hierarchy.domain, new Map())
    const subdomains = domains.get(hierarchy.domain)!
    if (!subdomains.has(hierarchy.subdomain)) subdomains.set(hierarchy.subdomain, [])
    subdomains.get(hierarchy.subdomain)!.push(course)
  }

  return (
    <div className="w-full">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <div className="max-w-3xl">
          <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Academy Learn</p>
          <h1 className="mt-4 text-4xl md:text-5xl font-semibold text-slate-900 dark:text-white">
            Structured learning paths
          </h1>
          <p className="mt-4 text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
            Explore guided courses designed for focused progression. Track your chapters, move step by step, and keep momentum.
          </p>
        </div>

        <div className="mt-10 space-y-10">
          {Array.from(domains, ([domain, subdomains]) => (
            <section key={domain}>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Domain</p>
              <h2 className="mt-1 text-2xl font-semibold">{domain}</h2>
              {Array.from(subdomains, ([subdomain, subdomainCourses]) => (
                <div key={subdomain} className="mt-5">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Subdomain</p>
                  <h3 className="mt-1 text-lg font-semibold">{subdomain}</h3>
                  <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
                    {subdomainCourses.map(course => (
                      <CourseCard
                        key={course.slug}
                        slug={course.slug}
                        title={course.meta.title}
                        description={course.meta.description}
                        chapterCount={course.chapters.length}
                        duration={course.meta.duration}
                        difficulty={course.meta.difficulty}
                        hierarchy={course.meta.hierarchy}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </section>
          ))}
          {otherCourses.length > 0 && (
            <section>
              <h2 className="text-2xl font-semibold">Other courses</h2>
              <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
                {otherCourses.map(course => (
                  <CourseCard
                    key={course.slug}
                    slug={course.slug}
                    title={course.meta.title}
                    description={course.meta.description}
                    chapterCount={course.chapters.length}
                    duration={course.meta.duration}
                    difficulty={course.meta.difficulty}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
