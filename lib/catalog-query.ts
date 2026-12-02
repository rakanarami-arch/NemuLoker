// Select the lowest worksite ID per job before joining. TiDB rejects correlated
// subqueries inside JOIN ... ON; the grouped relation keeps one row per job.
export const catalogQuery = `SELECT j.*, e.name AS company, e.verified, r.light,r.students,r.channel,
    site.city,site.address,site.lat,site.lng,site.confirmed
    FROM jobs j JOIN employers e ON j.employerId=e.id
    LEFT JOIN job_reviews r ON r.jobId=j.id AND r.version=j.version
    LEFT JOIN (
      SELECT jobId, MIN(id) AS siteId FROM job_worksites GROUP BY jobId
    ) chosen_site ON chosen_site.jobId=j.id
    LEFT JOIN job_worksites site ON site.id=chosen_site.siteId AND site.jobId=j.id
    ORDER BY j.id`;
