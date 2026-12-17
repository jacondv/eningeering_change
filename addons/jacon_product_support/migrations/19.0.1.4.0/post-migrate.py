"""Backfill per-request action numbers for existing tasks."""


def migrate(cr, version):
    cr.execute("""
        WITH numbered_tasks AS (
            SELECT id,
                   ROW_NUMBER() OVER (
                       PARTITION BY support_request_id
                       ORDER BY create_date, id
                   ) AS number
              FROM project_task
             WHERE support_request_id IS NOT NULL
        )
        UPDATE project_task task
           SET action_number = LPAD(
               numbered_tasks.number::text,
               GREATEST(3, LENGTH(numbered_tasks.number::text)),
               '0')
          FROM numbered_tasks
         WHERE task.id = numbered_tasks.id
    """)
    cr.execute("""
        UPDATE product_support_request request
           SET action_number_next = (
               SELECT COUNT(*)
                 FROM project_task task
                WHERE task.support_request_id = request.id
           )
    """)
