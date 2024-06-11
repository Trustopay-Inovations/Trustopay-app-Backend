const formFields = {
    fields: [
      {
        heading: "Name of the Project",
        sub_heading:"project",
        type:"text",
        field_count:1,
        dropdown:[],
        placeholder_text:"Enter Name of the Project",
        data_array:{},
        date:"date"
      },
      {
        heading: "No of Pages",
        sub_heading:"pages",
        type:"number",
        field_count:1,
        dropdown:[],
        placeholder_text:"No. of pages",
        data_array:{},
        date:"date"
      },   
       {
        heading: "Type of Pages",
        sub_heading:"type of pages",
        type:"checkbox",
        field_count:2,
        dropdown:"string",
        placeholder_text:"Choose option",
        data_array:{
            option_1:false,
            option_2:false
        },
        date:"date"
      },    
      {
        heading: "options",
        sub_heading:"options",
        type:"checkbox",
        field_count:2,
        dropdown:"string",
        placeholder_text:"choose option",
        data_array:{
            option_1:false,
            option_2:false
        },
        date:"date"
      },   
       {
        heading: "dropdown",
        sub_heading:"dropdown",
        type:"dropdown",
        field_count:1,
        dropdown:"string",
        placeholder_text:"dropdown menu",
        data_array:{
           option_1: "hvhjvjh",option_2:"jvjhvvjvjvhj"
        },
        date:"date"
      },
      {
        heading: "deadline",
        sub_heading:"deadline",
        type:"date",
        field_count:1,
        dropdown:"string",
        placeholder_text:"select project deadline",
        data_array:{
           
        },
        date:"date"
      },
    
    ]
  };

  module.exports = {
    formFields
  }