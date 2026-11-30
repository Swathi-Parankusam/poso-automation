
@Quotes
Feature: Quotes Management

    As a POSO user
    I want to create and manage insurance quotes
    So that quotes can be generated and verified for the selected policyholder and product

    Background:
        Given I open the Chromium browser
        And I log in to POSO with valid credentials
        When I navigate to Policy Management and select Quotes module

    @QUOTES_TC_001
    Scenario: QUOTES_TC_001 - Create a new quote for a Short Term Product, verify the details, edit and download the quote

        When I click on New Quote

        # Step 1: Policyholder Details
        And I select the Policyholder details
            | Field             | Value           |
            | Policyholder/Lead | Anna Turner    |

        And I click on Next

        # Step 2: Product Category
        And I select the Product Category details
            | Field         | Value                     |
            | Main Category | Short Term Products(STI)  |
            | Sub Category  | Specialized Lines (SPLNS) |
            | Product Group | All product groups        |

        And I click on Next

        # Step 3: Product Details
        And I select the Product Details
            | Field       | Value            |
            | Underwriter | All Underwriters |

        And I select the Short Term Product "Specialized Cover Insurance" with description "Insurance coverage for Specialized lines"

        And I click on "+ Add Coverage"

        And I select the Coverage Details
            | Field       | Value                  |
            | Coverage    | Professional Indemnity |
            | Description | Professional Indemnity |
            | Sum Insured | 50000                  |

        And I click on Next

        # Step 4: Additional Benefits
        And I select the "Data Recovery" benefit

        And I click on "+ Add Custom Benefit"

        And I add Custom Benefit 1
            | Field               | Value                        |
            | Benefit Name        | POSO Automation Benefit      |
            | Benefit Description | POSO automation test benefit |
            | Benefit Condition   | Subject to policy terms      |

        And I click on Next

        # Step 5: Payment Settings
        And I select the Short Term Payment Settings
            | Field             | Value   |
            | Payment Frequency | Monthly |

        And I click on Next

        # Step 6: Review and Calculate Premium
        And I enter the Rating details
            | Field    | Value |
            | Rate (%) | 1     |
            | Rate (%) | 1     |

        And I review the quote details and calculated premium

        When I click on Create Quote

        # Verify Created Quote in List
        Then I should see the created Quote in the Quotes list

        # Edit and Download Quote
        When I edit the created Quote
        And I verify the Quote details in the Edit Quote page
        And I click on Download Quote
        Then the Quote document should be downloaded successfully

        # Return to Quotes List
        When I click on Back to List
        Then I should be redirected to the Quotes list page

        And I log out from the POSO application


    @QUOTES_TC_002
    Scenario: QUOTES_TC_002 - Create a new quote for a Long Term Product, verify the details, edit and download the quote

        When I click on New Quote

        # Step 1: Policyholder Details
        And I select the Policyholder details
            | Field             | Value           |
            | Policyholder/Lead | John Automation |

        And I click on Next

        # Step 2: Product Category
        And I select the Product Category details
            | Field         | Value                   |
            | Main Category | Long Term Products(LTI) |
            | Sub Category  | Retail(RTL)             |
            | Product Group | Funeral(FL)             |

        And I click on Next

        # Step 3: Product Details
        And I select the Product Details
            | Field       | Value            |
            | Underwriter | All Underwriters |

        And I select the Long Term Product "PosoFuneral"

        And I click on Next

        # Step 4: Funeral Cover

        And I add Principal Member details
            | Field          | Value              |
            | Date of Birth  | 18-11-1975         |
            | Benefit Option | Option 1 – P15,000 |
            | Premium Basis  | Family             |

        And I click on "+ Spouse"

        And I add Spouse details
            | Field         | Value                 |
            | Full Name     | POSO Test Spouse      |
            | Date of Birth | 18-11-2005            |
            | Relationship  | Civil marriage spouse |

        And I click on "+ Child"

        And I add Child details
            | Field         | Value            |
            | Full Name     | POSO Test Child  |
            | Date of Birth | 18-11-2020       |
            | Relationship  | Biological child |

        And I select the "Full-time student" checkbox

        And I click on "+ Parent / Parent-in-Law"

        And I add Parent details
            | Field         | Value            |
            | Full Name     | POSO Test Parent |
            | Date of Birth | 18-11-1960       |
            | Relationship  | Parent           |
            | Cover Option  | Parent P15000    |

        And I click on "+ Extended Family"

        And I add Extended Family details
            | Field         | Value                  |
            | Full Name     | POSO Test Cousin       |
            | Date of Birth | 18-11-1995             |
            | Relationship  | Cousin                 |
            | Cover Option  | Extended Family P10000 |

        And I select Optional Benefits
            | Benefit         | Covered Members          |
            | Grocery Benefit | Principal Member, Spouse |

        And I select the Long Term Payment Settings
            | Field             | Value   |
            | Payment Frequency | Monthly |

        And I click on Next

        # Step 5: Review and Create Quote
        And I review the Long Term quote details
        When I click on Create Quote

        # Verify Created Quote in List
        Then I should see the created Quote in the Quotes list

        # Edit and Download Quote
        When I edit the created Quote
        And I verify the Quote details in the Edit Quote page
        And I click on Download Quote
        Then the Quote document should be downloaded successfully

        # Return to Quotes List
        When I click on Back to List
        Then I should be redirected to the Quotes list page

        And I log out from the POSO application
