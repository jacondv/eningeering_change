{
    'name': 'Procedures',
    'version': '19.0.1.1.0',
    'category': 'Productivity',
    'summary': 'Manage procedures and their Office Documents',
    'description': """
Procedures
==========
Manage procedure records and their supporting Word, Excel and PowerPoint
documents. Files remain Office Documents and use the existing ONLYOFFICE
editor, revision history and PDF functionality.
""",
    'author': 'Jacon',
    'license': 'LGPL-3',
    'depends': ['mail', 'jacon_office'],
    'data': [
        'security/ir.model.access.csv',
        'data/procedure_sequence.xml',
        'data/procedure_type_data.xml',
        'views/procedure_views.xml',
        'views/procedure_type_views.xml',
        'views/procedure_menus.xml',
    ],
    'installable': True,
    'application': True,
}
