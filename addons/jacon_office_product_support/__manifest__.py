{
    'name': 'Office Documents - Product Support',
    'version': '19.0.1.0.0',
    'category': 'Productivity',
    'summary': 'A Documents tab on the Product Support request form',
    'description': """
Office Documents - Product Support
==================================
Glue between `jacon_office` and Product Support: makes a request own Office
Documents and shows them in a Documents tab on its form. Installed automatically
when both are present; removing it only removes the tab.
""",
    'author': 'Jacon',
    'license': 'LGPL-3',
    'depends': ['jacon_office', 'jacon_product_support'],
    'data': [
        'views/product_support_request_views.xml',
    ],
    'auto_install': True,
    'installable': True,
    'application': False,
}
