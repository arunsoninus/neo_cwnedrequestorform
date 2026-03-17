sap.ui.define([
		"./services",
		"./configuration", "./dataformatter",
		"./utility", "sap/ui/core/ValueState"
	], function (Services, Config, Formatter, Utility, ValueState) {
		"use strict";
		var validation = ("nus.edu.sg.cwsnedapwrequest.utils.validation", {

			initializeAllValueStates: function (component) {
				component.AppModel.setProperty("/cwsRequest/validationRequest", {});
			},

			/**
			 * On Enter Duration
			 */
			validateDatesNDuration: function (component) {
				var startDate = component.AppModel.getProperty("/cwsRequest/createCWSRequest/START_DATE");
				var endDate = component.AppModel.getProperty("/cwsRequest/createCWSRequest/END_DATE");
				var durationDays = component.AppModel.getProperty("/cwsRequest/createCWSRequest/DURATION_DAYS");
				var message = "";
				startDate = (startDate) ? startDate.setHours(0, 0, 0, 0) : null;
				endDate = (endDate) ? endDate.setHours(0, 0, 0, 0) : null;

				// startDate = (startDate) ? new Date(startDate).toGMTString() : null;
				// endDate = (endDate) ? new Date(endDate).toGMTString() : null;

				//Validate Start and End Date
				var diffDays, diffMonth;
				if (startDate && endDate) {
					diffDays = Formatter.getDaysDiff(startDate, endDate);
					/*message = (diffDays == 0) ?
						"Start and End Date can't be same" : (diffDays < 0) ? "Start date must be before the end date." : "";
						*/

					message = (diffDays < 0) ? "Start date must be before the end date." : "";

					if (durationDays && !message) {
						diffDays = (diffDays == 0) ? 1 : diffDays + 1;
						message = (diffDays < Number(durationDays)) ?
							"Duration entered (" + durationDays +
							") is greater than the date range.\n Please select valid range or provide correct duration" :
							"";
					}

					if (!message && diffMonth > 3) {
						message = "Please contact NUS Services Hub for assistance as the end date of the request has exceeded 3 months";
					}
				}
				return message;
			},

			/**
			 * Validate a Request Upon Submission
			 */
			validateCwsRequest: function (component, sourceAction) {
				var data = component.AppModel.getProperty("/cwsRequest/createCWSRequest");
				var validationElement = {};
				var validateResponse = {
					"messageList": []
				};
				if (validateResponse.messageList.length === 0) {
					this.validateBasicInfoNDuration(data, validationElement, validateResponse.messageList, component);
					this.validateDuration(data.durationSplitList, validationElement, validateResponse.messageList, component);

					this.validateClientWorkDetails(data, validationElement, validateResponse.messageList, component);
					// this.validatePaymentDetails(data.paymentList, validationElement, validateResponse.messageList, component);
					// this.validatePaymentDetailsShare(data.paymentList, validationElement, validateResponse.messageList, component);
					this.validatePaymentDetailsMont(data.paymentList, validationElement, validateResponse.messageList, component, false, data); //Added editrequest(existing Parameter) false and cwsrequest data CW0146

					if (sourceAction === "RESUBMIT")
						this.validateReceivedNAgreedPayments(data, validationElement, validateResponse.messageList, component);
					// this.validatePaymentDetailsOthers(data.paymentList, validationElement, validateResponse.messageList, component);
					this.validateAttachments(data.attachmentList, validationElement, validateResponse.messageList, component);

					if (data.DURATION_DAYS && data.WORK_HOURS && data.TIME_OFF_REQD)
						this.validateClientWD(data, validationElement, validateResponse.messageList, component);
					// if (data.assistanceList)
					// 	this.validateAssistance(data.assistanceList, validationElement, validateResponse.messageList, component);
				}
				validateResponse.isValid = (validateResponse.messageList.length > 0) ? false : true;
				component.AppModel.setProperty("/cwsRequest/validationRequest", validationElement);
				return validateResponse;
			},

			validateReceivedNAgreedPayments: function (data, validationElement, messageList, component) {
				var agreedAmount = 0,
					receivedAmount = 0;

				var messageElement = {
					"type": "Error",
					"sTitle": "Agreed Payments Error",
					"active": false,
					"counter": 0
				};

				jQuery.sap.each(data.paymentList, function (i, pElement) {
					if (pElement.REMUNERATION_TYPE === component.getI18n("CwsRequest.Rmn.Monetary")) {
						agreedAmount += parseFloat(pElement.AMOUNT);
					}
				});

				jQuery.sap.each(data.receivedPaymentList, function (i, pElement) {
					if (pElement.REMUNERATION_TYPE === component.getI18n("CwsRequest.Rmn.Monetary") && pElement.PAYMENT_REQ_STATUS !== "64") {
						receivedAmount += parseFloat(pElement.AMOUNT);
					}
				});

				if (agreedAmount > 0 && receivedAmount > 0 && (agreedAmount < receivedAmount)) {
					messageElement.message = component.getI18n("CwsRequest.Paymentdetails.AgrredAmtVsRecAmt");
					messageElement.counter++;
					messageList.push(messageElement);
				}
			},

			validateDuration: function (data, validationElement, messageList, component) {
				var messageElement = {
					"type": "Error",
					"sTitle": "Duration Error",
					"active": false,
					"counter": 0
				};
				var sumofAbove = 0;
				var durationDays = component.AppModel.getProperty("/cwsRequest/createCWSRequest/DURATION_DAYS");
				if (!durationDays || (durationDays && (parseFloat(durationDays) > 0.00 ||
						parseFloat(durationDays) > 0))) {
					for (var i = 0; i < data.length; i++) {
						sumofAbove += Number(data[i].DURATION);
					}
					if (parseFloat(sumofAbove) !== parseFloat(durationDays)) {
						component.AppModel.setProperty("/durationState", "Error");
						validationElement.durationVState = "Error";
						messageElement.message = component.getI18n("CwsRequest.basicinfo.Duration");
						messageList.push(messageElement);
					} else {
						component.AppModel.setProperty("/durationState", "None");
						validationElement.durationVState = "None";
					}
				}
			},
			/**
			 * Validate On editing Approved Requests for received payments
			 */
			validateOnEditApprovedRequests: function (component) {
				var sValid = true;
				var oPayload = component.AppModel.getProperty("/oRequestHistory");
				if (oPayload.length > 1) {
					for (let i = 0; i < oPayload.length; i++) {
						var request = oPayload[i];
						// Check if the requestStatus contains the word "Pending"
						if (request.requestStatus.includes("Pending")) {
							sValid = false;
						}
					}
				}
				var validateResponse = {
					"messageList": []
				};
				if (!sValid) {
					validateResponse.messageList.push({
						"type": "Error",
						"sTitle": component.getI18n("CwsRequest.Edit.NotAllowed"),
						"active": false,
						"counter": 1,
						"message": "Change Request is already pending against " + component.AppModel.getProperty(
							"/cwsRequest/createCWSRequest/REQUEST_ID")
					});
				} else {
					var data = component.AppModel.getProperty("/cwsRequest/createCWSRequest");
					var validationElement = {};
					if (validateResponse.messageList.length === 0) {
						this.validatePaymentDetailsMont(data.receivedPaymentList, validationElement, validateResponse.messageList, component, true, data); //Added CWS request data - BAU CW0146
						this.validatePayStatus(data.receivedPaymentList, validateResponse.messageList, component);
					}

					validateResponse.isValid = (validateResponse.messageList.length > 0) ? false : true;
					component.AppModel.setProperty("/cwsRequest/validationRequest", validationElement);
				}

				return validateResponse;
			},
			/**
			 * Validation of Payment Status for Received Payment
			 */
			validatePayStatus: function (receivedPaymentList, messageList, component) {
				const isAllowed = !Array.isArray(receivedPaymentList) ? true : !receivedPaymentList.some(item =>
					item.PAYMENT_REQ_STATUS === "61");

				var messageElement = {
					"type": "Error",
					"sTitle": component.getI18n("CwsRequest.PaymentTitle"),
					"active": false,
					"counter": 0
				};

				if (!isAllowed) {
					// messageElement.counter += 1;
					messageElement.message = component.getI18n("CwsRequest.EditPaymentPending.Message");
					messageList.push(messageElement);
				}
			},
			/**
			 * Validate Upon Update Receivables
			 */
			validateUpdateReceivables: function (component) {
				var data = component.AppModel.getProperty("/cwsRequest/createCWSRequest");
				var validationElement = {};
				var validateResponse = {
					"messageList": []
				};
				if (validateResponse.messageList.length === 0) {
					this.validatePaymentDetailsMont(data.paymentList, validationElement, validateResponse.messageList, component, false, data); //Added CWS request data - BAU CW0146
					this.validateBusinessPayment(data.receivedPaymentList, validationElement, validateResponse.messageList, component);
				}
				validateResponse.isValid = (validateResponse.messageList.length > 0) ? false : true;
				component.AppModel.setProperty("/cwsRequest/validationRequest", validationElement);
				return validateResponse;
			},

			/**
			 * Validate Basic Info Duration
			 */
			validateBasicInfoNDuration: function (data, validationElement, messageList, component) {
				var messageElement = {
					"type": "Error",
					"sTitle": component.getI18n("CwsRequest.BasicInfoTitle"),
					"active": false,
					"counter": 0
				};
				var valueFieldProperties = component.getI18n("CwsRequest.basicNDatesFields").split(",");
				var valueStateProperties = component.getI18n("CwsRequest.basicNDatesFieldsVState").split(",");

				jQuery.sap.each(valueFieldProperties, function (i) {
					validationElement[valueStateProperties[i]] = ValueState.None;
					if (!data[valueFieldProperties[i]] || (data[valueFieldProperties[i]] && (parseFloat(data[valueFieldProperties[i]]) <= 0.00 ||
							parseFloat(data[valueFieldProperties[i]]) <= 0))) {
						validationElement[valueStateProperties[i]] = ValueState.Error;
						messageElement.counter += 1;
					}
				});

				if (messageElement.counter > 0) {
					messageElement.message = component.getI18n("CwsRequest.RequiredFields.Message");
					messageList.push(messageElement);
				}
			},
			/**
			 * Validate Client Work Details
			 */
			validateClientWorkDetails: function (data, validationElement, messageList, component) {
				var messageElement = {
					"type": "Error",
					"sTitle": component.getI18n("CwsRequest.ClienWorkTitle"),
					"active": false,
					"counter": 0
				};
				var valueFieldProperties = component.getI18n("CwsRequest.clientWorkFields").split(",");
				var valueStateProperties = component.getI18n("CwsRequest.clientWorkFieldsVState").split(",");

				jQuery.sap.each(valueFieldProperties, function (i) {
					validationElement[valueStateProperties[i]] = ValueState.None;
					if (!data[valueFieldProperties[i]]) {
						validationElement[valueStateProperties[i]] = ValueState.Error;
						messageElement.counter += 1;
						if (valueFieldProperties[i] === "PROPERTY_DETAILS" && data.PROPERTY_USAGE === 'LVY03') {
							messageElement.counter = messageElement.counter - 1;
							validationElement[valueStateProperties[i]] = ValueState.None;
						}
					}
				});
				jQuery.sap.each(data, function (i) {
					validationElement["vStateTimeoff"] = ValueState.None;
					if (data.WORK_HOURS === "WT02" || data.WORK_HOURS === "WT03") {
						if (!data.TIME_OFF_REQD || data.TIME_OFF_REQD <= 0) {
							validationElement["vStateTimeoff"] = ValueState.Error;
							messageElement.counter += 1;
						}
					}
				});

				if (messageElement.counter > 0) {
					messageElement.message = component.getI18n("CwsRequest.RequiredFields.Message");
					messageList.push(messageElement);
				}
			},

			validateClientWD: function (data, validationElement, messageList, component) {
				var messageElement = {
					"type": "Error",
					"sTitle": component.getI18n("CwsRequest.ClienWorkTitle"),
					"active": false,
					"counter": 0
				};
				// validationElement["vStateTimeoff"] = ValueState.None;
				if ((parseFloat(data.TIME_OFF_REQD) > parseFloat(data.DURATION_DAYS)) && (data.WORK_HOURS === "WT02" || data.WORK_HOURS === "WT03")) { // Both
					validationElement["vStateTimeoff"] = ValueState.Error;
					messageElement.message = "Time off should be less than or equal to Duration days.";
					messageList.push(messageElement);
				}

				// if ((parseFloat(data.TIME_OFF_REQD) !== parseFloat(data.DURATION_DAYS)) && data.WORK_HOURS === "WT03") { // During 
				// 	validationElement["vStateTimeoff"] = ValueState.Error;
				// 	messageElement.message = "Time off and Duration days should be same.";
				// 	messageList.push(messageElement);
				// }

			},

			validatePaymentDetails: function (data, validationElement, messageList, component) {
				var messageElement = {
					"type": "Error",
					"sTitle": component.getI18n("CwsRequest.PaymentTitle"),
					"active": false,
					"counter": 0
				};
				var valueFieldProperties = component.getI18n("CwsRequest.paymentDetails").split(",");
				var valueStateProperties = component.getI18n("CwsRequest.paymentDetailsVState").split(",");

				jQuery.sap.each(data, function (i) {
					validationElement[valueStateProperties[0]] = ValueState.None;
					if ((!data[i][valueFieldProperties[0]] || parseInt(data[i][valueFieldProperties[0]], 0) === 0)) {
						validationElement[valueStateProperties[0]] = ValueState.Error;
						messageElement.counter += 1;
					}
				});

				if (messageElement.counter > 0) {
					messageElement.message = component.getI18n("CwsRequest.RequiredFields.Message");
					messageList.push(messageElement);
				}
			},

			/**
			 * Validate Payment Details
			 */

			validatePaymentDetailsAmount: function (data, validationElement, messageList, component) {
				var messageElement = {
					"type": "Error",
					"sTitle": component.getI18n("CwsRequest.PaymentTitle"),
					"active": false,
					"counter": 0
				};
				var valueFieldProperties = component.getI18n("CwsRequest.paymentDetailsStock").split(",");
				var valueStateProperties = component.getI18n("CwsRequest.paymentDetailsstockVState").split(",");

				// jQuery.sap.each(data, function (i) {
				// 	validationElement[valueStateProperties[0]] = ValueState.None;
				// 	if ((!data[i][valueFieldProperties[0]] || parseInt(data[i][valueFieldProperties[0]], 0) === 0) && (data[i].REMUNERATION_TYPE ===
				// 			"RMN02")) {
				// 		validationElement[valueStateProperties[0]] = ValueState.Error;
				// 		messageElement.counter += 1;
				// 	}
				// });

				jQuery.sap.each(data, function (i, dataElement) {
					for (var j = 0; j < valueStateProperties.length; j++) {
						dataElement[valueStateProperties[j]] = ValueState.None;
						if ((!dataElement[valueFieldProperties[j]] || parseInt(dataElement[valueFieldProperties[j]], 0) === 0) && (dataElement.REMUNERATION_TYPE ===
								component.getI18n("CwsRequest.Rmn.Stock"))) {
							dataElement[valueStateProperties[j]] = ValueState.Error;
							messageElement.counter += 1;
						}
					}
				});

				var valueFieldProperties = component.getI18n("CwsRequest.paymentDetailsStockopt").split(",");
				var valueStateProperties = component.getI18n("CwsRequest.paymentDetailsstockoptVState").split(",");

				// jQuery.sap.each(data, function (i) {
				// 	validationElement[valueStateProperties[0]] = ValueState.None;
				// 	if ((!data[i][valueFieldProperties[0]] || parseInt(data[i][valueFieldProperties[0]], 0) === 0) && (data[i].REMUNERATION_TYPE ===
				// 			"RMN01")) {
				// 		validationElement[valueStateProperties[0]] = ValueState.Error;
				// 		messageElement.counter += 1;
				// 	}
				// });

				jQuery.sap.each(data, function (i, dataElement) {
					for (var j = 0; j < valueStateProperties.length; j++) {
						dataElement[valueStateProperties[j]] = ValueState.None;
						if ((!dataElement[valueFieldProperties[j]] || parseInt(dataElement[valueFieldProperties[j]], 0) === 0) && (dataElement.REMUNERATION_TYPE ===
								component.getI18n("CwsRequest.Rmn.StockOption"))) {
							dataElement[valueStateProperties[j]] = ValueState.Error;
							messageElement.counter += 1;
						}
					}
				});

				if (messageElement.counter > 0) {
					messageElement.message = component.getI18n("CwsRequest.Amount.Message");
					messageList.push(messageElement);
				}
			},

			validatePaymentDetailsShare: function (data, validationElement, messageList, component) {
				var messageElement = {
					"type": "Error",
					"sTitle": component.getI18n("CwsRequest.PaymentTitle"),
					"active": false,
					"counter": 0
				};
				var valueFieldProperties = component.getI18n("CwsRequest.paymentShare").split(",");
				var valueStateProperties = component.getI18n("CwsRequest.paymentShareVState").split(",");

				// jQuery.sap.each(data, function (i) {
				// 	validationElement[valueStateProperties[0]] = ValueState.None;
				// 	if ((!data[i][valueFieldProperties[0]] || parseInt(data[i][valueFieldProperties[0]], 0) === 0) && (data[i].REMUNERATION_TYPE ===
				// 			"RMN03")) {
				// 		validationElement[valueStateProperties[0]] = ValueState.Error;
				// 		messageElement.counter += 1;
				// 	}
				// });

				jQuery.sap.each(data, function (i, dataElement) {
					for (var j = 0; j < valueStateProperties.length; j++) {
						dataElement[valueStateProperties[j]] = ValueState.None;
						if ((!dataElement[valueFieldProperties[j]] || parseInt(dataElement[valueFieldProperties[j]], 0) === 0) && (dataElement.REMUNERATION_TYPE ===
								component.getI18n("CwsRequest.Rmn.Shares"))) {
							dataElement[valueStateProperties[j]] = ValueState.Error;
							messageElement.counter += 1;
						}
					}
				});

				if (messageElement.counter > 0) {
					messageElement.message = component.getI18n("CwsRequest.Shares.Message");
					messageList.push(messageElement);
				}
			},

			validatePaymentDetailsOthers: function (data, validationElement, messageList, component) {
				var messageElement = {
					"type": "Error",
					"sTitle": component.getI18n("CwsRequest.PaymentTitle"),
					"active": false,
					"counter": 0
				};
				var valueFieldProperties = component.getI18n("CwsRequest.paymentother").split(",");
				var valueStateProperties = component.getI18n("CwsRequest.paymentotherVState").split(",");

				// jQuery.sap.each(data, function (i) {
				// 	validationElement[valueStateProperties[0]] = ValueState.None;
				// 	if ((!data[i][valueFieldProperties[0]] || parseInt(data[i][valueFieldProperties[0]], 0) === 0) && (data[i].REMUNERATION_TYPE ===
				// 			"RMN05")) {
				// 		validationElement[valueStateProperties[0]] = ValueState.Error;
				// 		messageElement.counter += 1;
				// 	}
				// });

				jQuery.sap.each(data, function (i, dataElement) {
					for (var j = 0; j < valueStateProperties.length; j++) {
						dataElement[valueStateProperties[j]] = ValueState.None;
						if ((!dataElement[valueFieldProperties[j]] || parseInt(dataElement[valueFieldProperties[j]], 0) === 0) && (dataElement.REMUNERATION_TYPE ===
								component.getI18n("CwsRequest.Rmn.Other"))) {
							dataElement[valueStateProperties[j]] = ValueState.Error;
							messageElement.counter += 1;
						}
					}
				});

				if (messageElement.counter > 0) {
					messageElement.message = component.getI18n("CwsRequest.Other.Message");
					messageList.push(messageElement);
				}
			},

			validatePaymentDetailsMont: function (data, validationElement, messageList, component, isEditRequest, oCwsRequest) { //Added CWS Request data - BAU CW0146
				var messageElement = {
					"type": "Error",
					"sTitle": component.getI18n("CwsRequest.PaymentTitle"),
					"active": false,
					"counter": 0
				};
				var valueFieldProperties, valueStateProperties;
				if (!isEditRequest) {
					valueFieldProperties = component.getI18n("CwsRequest.paymentMont").split(",");
					valueStateProperties = component.getI18n("CwsRequest.paymentMontVState").split(",");
					jQuery.sap.each(data, function (i, dataElement) {
						for (var j = 0; j < valueStateProperties.length; j++) {
							validationElement[valueStateProperties[j]] = ValueState.None;
							dataElement[valueStateProperties[j]] = ValueState.None;
							if ((!dataElement[valueFieldProperties[j]] || parseFloat(dataElement[valueFieldProperties[j]], 0) === 0) && (dataElement.REMUNERATION_TYPE ===
									component.getI18n("CwsRequest.Rmn.Monetary")) && (oCwsRequest.REQUEST_TYPE ===
									component.getI18n("CwsRequest.CWSProcess"))) { //Added CWS Request data - BAU CW0146
								dataElement[valueStateProperties[j]] = ValueState.Error;
								validationElement[valueStateProperties[j]] = ValueState.Error;
								messageElement.counter += 1;
							}
						}
					});

					if (messageElement.counter > 0) {
						messageElement.message = component.getI18n("CwsRequest.Mont.Message");
						messageList.push(messageElement);
					}
				} else { //Validation for Edit Approved Requests
					valueFieldProperties = component.getI18n("CwsRequest.EditApproved.paymentProps").split(",");
					valueStateProperties = component.getI18n("CwsRequest.EditApproved.paymentPropsVState").split(",");
					var fieldValue = "";

					jQuery.sap.each(data, function (i, dataElement) {
						for (var j = 0; j < valueStateProperties.length; j++) {
							dataElement.paymentrefVState = ValueState.None;
							dataElement.paymentdateVState = ValueState.None;
							fieldValue = dataElement[valueFieldProperties[j]] + "";
							if (fieldValue && fieldValue.trim().length > 0) {
								if ((isNaN(fieldValue) || (!isNaN(fieldValue) && parseInt(fieldValue, 0) != 0)) &&
									!(dataElement.PAYMENT_REF_NO && dataElement.PAYMENT_DATE)) {
									dataElement.paymentrefVState = ValueState.Error;
									dataElement.paymentdateVState = ValueState.Error;
									messageElement.counter += 1;
								}
							}
						}
					});

					if (messageElement.counter > 0) {
						messageElement.message = component.getI18n("CwsRequest.EditRequest.title");
						messageList.push(messageElement);
					}
				}

			},

			validateAssistance: function (data, validationElement, messageList, component) {
				var messageElement = {
					"type": "Error",
					"sTitle": component.getI18n("CwsRequest.Assistance"),
					"active": false,
					"counter": 0
				};
				var valueFieldProperties = component.getI18n("CwsRequest.Assistanceprops").split(",");
				var valueStateProperties = component.getI18n("CwsRequest.AssistanceVState").split(",");

				// jQuery.sap.each(valueFieldProperties, function (i) {
				// 	validationElement[valueStateProperties[i]] = ValueState.None;
				// 	for (var k = 0; k < data.length; k++) {
				// 		if (!data[k][valueFieldProperties[i]]) {
				// 			validationElement[valueStateProperties[i]] = ValueState.Error;
				// 			messageElement.counter += 1;
				// 		}
				// 	}
				// });

				jQuery.sap.each(data, function (i, dataElement) {
					for (var j = 0; j < valueStateProperties.length; j++) {
						dataElement[valueStateProperties[j]] = ValueState.None;
						validationElement[valueStateProperties[j]] = ValueState.None;
						if (!dataElement[valueFieldProperties[j]]) {
							dataElement[valueStateProperties[j]] = ValueState.Error;
							validationElement[valueStateProperties[j]] = ValueState.Error;
							messageElement.counter += 1;
						}
					}
				});

				if (messageElement.counter > 0) {
					messageElement.message = component.getI18n("CwsRequest.Assistance.Message");
					messageList.push(messageElement);
				}
			},

			validateAttachments: function (data, validationElement, messageList, component) {
				var messageElement = {
					"type": "Error",
					"sTitle": "Attachment",
					"active": false,
					"counter": 0
				};
				if (!data || data.results.length === 0) {
					messageElement.counter = 1;
				} else {
					messageElement.counter = 0;
				}

				if (messageElement.counter > 0) {
					messageElement.message = component.getI18n("CwsRequest.Attachmnent.Message");
					messageList.push(messageElement);
				}
			},

			validateBusinessPayment: function (data, validationElement, messageList, component) {
				var messageElement = {
					"type": "Error",
					"sTitle": component.getI18n("CwsRequest.PaymentTitle"),
					"active": false,
					"counter": 0
				};
				var valueFieldProperties = component.getI18n("CwsRequest.businesspaymentDetails").split(",");
				var valueStateProperties = component.getI18n("CwsRequest.businesspaymentDetailsVState").split(",");

				// jQuery.sap.each(data, function (i, dataElement) {
				// 	for (var j = 0; j < valueStateProperties.length; j++) {
				// 		dataElement[valueStateProperties[j]] = ValueState.None;
				// 		if (!dataElement[valueFieldProperties[j]]) {
				// 			dataElement[valueStateProperties[j]] = ValueState.Error;
				// 			messageElement.counter += 1;
				// 		}
				// 	}
				// });

				jQuery.sap.each(data, function (i, dataElement) {
					for (var j = 0; j < valueStateProperties.length; j++) {
						dataElement[valueStateProperties[j]] = ValueState.None;
						validationElement[valueStateProperties[j]] = ValueState.None;
						if (!dataElement[valueFieldProperties[j]]) {
							dataElement[valueStateProperties[j]] = ValueState.Error;
							validationElement[valueStateProperties[j]] = ValueState.None;
							messageElement.counter += 1;
						}
					}
				});

				if (messageElement.counter > 0) {
					messageElement.message = component.getI18n("CwsRequest.RequiredFields.Message");
					messageList.push(messageElement);
				}
			},

			_fnSubmitValidation: function (component) {
				var aValidation = [];
				var userRole = component.AppModel.getProperty("/userRole");
				var claimItems = component.AppModel.getProperty("/claimRequest/createClaimRequest/EclaimsItemDataDetails");
				var claimRequestType = component.AppModel.getProperty("/claimRequest/createClaimRequest/claimRequestType");
				var claimType = component.AppModel.getProperty("/claimRequest/createClaimRequest/claimType");
				if (!claimRequestType && userRole === 'ESS') {
					claimRequestType = 'Daily';
				}
				claimItems = Utility._fnSortingEclaimItemData(claimItems);
				var hasValidationError = false;
				var aResultClaimItems = [];
				var aRateTypeList = component.AppModel.getProperty("/claimRequest/selMonthRateTypeNamountList");
				if (!!component.AppModel.getProperty("/claimRequest/createClaimRequest/ADD_APP_1_STAFF_ID") && !!component.AppModel.getProperty(
						"/claimRequest/createClaimRequest/ADDITIONAL_APP_2_STAFF_ID")) {
					if ((component.AppModel.getProperty("/claimRequest/createClaimRequest/ADD_APP_1_STAFF_ID") === component.AppModel.getProperty(
							"/claimRequest/createClaimRequest/ADDITIONAL_APP_2_STAFF_ID")) && component.AppModel.getProperty(
							"/claimRequest/createClaimRequest/ADD_APP_1_STAFF_ID") !== "" && component.AppModel.getProperty(
							"/claimRequest/createClaimRequest/ADDITIONAL_APP_2_STAFF_ID") !== "") {
						if (!hasValidationError) {
							hasValidationError = true;
						}
						aValidation.push(this._formatMessageList("Error", "Additional Approver", component.getI18n("AdditionalApproverMatch"),
							"Additional Approvers"));
					}
				}

				//validate whether Bank Details and Cost Distribution values are set
				//var staffInfo = component.AppModel.getProperty("/staffInfo");

				var bankInfoFlag = component.AppModel.getProperty("/claimRequest/bankInfoFlag");
				var costDistFlag = component.AppModel.getProperty("/claimRequest/costDistFlag");

				if (bankInfoFlag === 'N') {
					if (!hasValidationError) {
						hasValidationError = true;
					}
					aValidation.push(this._formatMessageList("Error", "Bank Detail", component.getI18n("BankDetails"),
						"Bank Details"));
				}
				if (costDistFlag === 'N') {
					if (!hasValidationError) {
						hasValidationError = true;
					}
					aValidation.push(this._formatMessageList("Error", "Cost Distribution", component.getI18n("CostDistDetails"),
						"Cost Dist"));
				}

				if (claimItems) {
					for (var i = 0; i < claimItems.length; i++) {
						var item = claimItems[i];
						//To default all the Value state and value state text for all the columns
						this._fnDefaultAllValueStateAndValueStateText(item);
						var claimDate = item.CLAIM_START_DATE;
						item.havingAnyError = false;
						if (!item.RATE_TYPE) {
							item.valueStateRateType = "Error";
							item.valueStateTextRateType = "Mandatory field";
							if (!item.havingAnyError) {
								item.havingAnyError = true;
							}
							if (!hasValidationError) {
								hasValidationError = true;
							}
							aValidation.push(this._formatMessageList("Error", "Rate Type", component.getI18n("RateTypeRequired"), claimDate));
						} else if (item.RATE_TYPE === '10') {

							if (!item.START_TIME && claimRequestType === "Daily") {
								item.valueStateStartTime = "Error";
								item.valueStateTextStartTime = "Mandatory field";
								if (!item.havingAnyError) {
									item.havingAnyError = true;
								}
								if (!hasValidationError) {
									hasValidationError = true;
								}
								aValidation.push(this._formatMessageList("Error", "Start Time", component.getI18n("StarttimeRequired"), claimDate));

							}

							if (!item.END_TIME && claimRequestType === "Daily") {
								item.valueStateEndTime = "Error";
								item.valueStateTextEndTime = "Mandatory field";
								if (!item.havingAnyError) {
									item.havingAnyError = true;
								}
								if (!hasValidationError) {
									hasValidationError = true;
								}
								aValidation.push(this._formatMessageList("Error", "End Time", component.getI18n("EndtimeRequired"), claimDate));
							}
							if (item.valueStateEndTime !== "Error" && item.valueStateStartTime !== "Error" && claimRequestType === "Daily") {
								// handling start time
								var claimStartDate = new Date(item.CLAIM_START_DATE);
								var arrStartTime = item.START_TIME.split(":");
								claimStartDate.setHours(parseInt(arrStartTime[0], 10));
								if (arrStartTime.length === 2) {
									claimStartDate.setMinutes(parseInt(arrStartTime[1], 10));
								} else {
									claimStartDate.setMinutes(0);
								}
								//handling end time
								var claimEndDate = new Date(item.CLAIM_END_DATE);
								var arrEndTime = item.END_TIME.split(":");
								claimEndDate.setHours(parseInt(arrEndTime[0], 10));
								if (arrEndTime.length === 2) {
									claimEndDate.setMinutes(parseInt(arrEndTime[1], 10));
								} else {
									claimEndDate.setMinutes(0);
								}

								//calculate hours between two dates
								var differenceHours = Math.abs(claimEndDate - claimStartDate) / 36e5;
								var calcDifferenceHours = differenceHours;
								var timeLimit;
								/*if (claimStartDate.getDay() >= 1 && claimStartDate.getDay() <= 4) {
									if (differenceHours >= 8.5) {
										calcDifferenceHours = differenceHours - 1;
										timeLimit = calcDifferenceHours;
									} else {
										timeLimit = differenceHours;
									}

								} else if (claimStartDate.getDay() === 5) {
									if (differenceHours >= 8) {
										calcDifferenceHours = differenceHours - 1;
										timeLimit = calcDifferenceHours;
									} else {
										timeLimit = differenceHours;
									}

								}*/

								/****** Changed computation Logic for PTT - to deduct 1 hour if the staff has worked for 8 hours or more ****/
								if (claimType === component.getI18n("PTT") && differenceHours >= 8) {
									calcDifferenceHours = differenceHours - 1;
									timeLimit = calcDifferenceHours;
								} else {
									timeLimit = differenceHours;
									timeLimit = timeLimit.toFixed(2);
								}
								/**** End of Change for Computation Logic *****/

								if (parseFloat(item.HOURS_UNIT) > parseFloat(timeLimit)) {
									//	item.HOURS_UNIT = calcDifferenceHours;
									//	} else {
									if (!item.havingAnyError) {
										item.havingAnyError = true;
									}
									if (!hasValidationError) {
										hasValidationError = true;
									}
									aValidation.push(this._formatMessageList("Error", "Start Time", component.getI18n("CalculatedHours"), claimDate));
								}

								item.claimStartDate = claimStartDate;
								item.claimEndDate = claimEndDate;

							}
							if (item.claimStartDate > item.claimEndDate) {
								if (!item.havingAnyError) {
									item.havingAnyError = true;
								}
								if (!hasValidationError) {
									hasValidationError = true;
								}
								aValidation.push(this._formatMessageList("Error", "Start Time", component.getI18n("StartTimeGtEndTime"), claimDate));
							}

						}

						if (item.IS_DISCREPENCY) {
							if (!item.DISC_RATETYPE_AMOUNT) {
								item.valueStateDiscAmount = "Error";
								item.valueStateTextDiscAmount = "Mandatory field";
								if (!item.havingAnyError) {
									item.havingAnyError = true;
								}
								if (!hasValidationError) {
									hasValidationError = true;
								}
								aValidation.push(this._formatMessageList("Error", "Discrepency Rate Amount", component.getI18n("DiscRateTypeAmountRequired"),
									claimDate));
							} else {
								for (var k = 0; k < aRateTypeList.length; k++) {
									if (item.RATE_TYPE === aRateTypeList[k].RateTypeCode) {
										if (parseFloat(item.DISC_RATETYPE_AMOUNT) > parseFloat(aRateTypeList[k].MAX_LIMIT)) {
											if (!item.havingAnyError) {
												item.havingAnyError = true;
											}
											if (!hasValidationError) {
												hasValidationError = true;
											}
											var sMessage = aRateTypeList[k].RateTypeDesc + " rate cannot exceed $" + aRateTypeList[k].MAX_LIMIT;
											aValidation.push(this._formatMessageList("Error", "Amount Discrepancy", sMessage, claimDate));
										}
									}
								}
							}
							if (!item.REMARKS) {
								item.valueStateDiscAmount = "Error";
								item.valueStateTextDiscAmount = "Mandatory field";
								if (!item.havingAnyError) {
									item.havingAnyError = true;
								}
								if (!hasValidationError) {
									hasValidationError = true;
								}
								aValidation.push(this._formatMessageList("Error", "Remarks", component.getI18n("RemarksRequired"), claimDate));

							}

						} else {
							for (var k = 0; k < aRateTypeList.length; k++) {
								if (item.RATE_TYPE === aRateTypeList[k].RateTypeCode) {
									if (parseFloat(item.RATE_TYPE_AMOUNT) > parseFloat(aRateTypeList[k].MAX_LIMIT)) {
										if (!item.havingAnyError) {
											item.havingAnyError = true;
										}
										if (!hasValidationError) {
											hasValidationError = true;
										}
										var sMessage = aRateTypeList[k].RateTypeDesc + " rate cannot exceed $" + aRateTypeList[k].MAX_LIMIT;
										aValidation.push(this._formatMessageList("Error", "Amount Discrepancy", sMessage, claimDate));
									}
								}
							}
						}

						// wbs check
						if (item.WBS) {
							//call WBS validate API 
							var oHeaders = Utility._headerToken(component);
							var wbsSetItem = {};
							var saveObj = {};
							wbsSetItem.WBS = [];
							wbsSetItem.WBS.push(item.WBS);
							saveObj.WBSRequest = wbsSetItem;
							var serviceUrl = Config.dbOperations.checkWbs;
							var wbsValidateModel = new sap.ui.model.json.JSONModel();
							wbsValidateModel.loadData(serviceUrl, JSON.stringify(saveObj), false, "POST", null, null, oHeaders);
							if (wbsValidateModel.getData().EtOutput.item.EvStatus === 'E') {
								item.valueStateWbs = "Error";
								item.valueStateTextWbs = wbsValidateModel.getData().EtOutput.item.EvMsg;
								if (!item.havingAnyError) {
									item.havingAnyError = true;
								}
								if (!hasValidationError) {
									hasValidationError = true;
								}
								aValidation.push(this._formatMessageList("Error", "WBS Element", wbsValidateModel.getData().EtOutput.item.EvMsg, claimDate));
							} else {
								item.WBS = wbsValidateModel.getData().EtOutput.item.EvActwbs;
								item.WBS_DESC = wbsValidateModel.getData().EtOutput.item.EvWbsdesc;
							}
						} else {
							item.valueStateWbs = "None";
							item.valueStateTextWbs = "";
						}

						//future dated records cannot be submitted
						if (new Date(item.CLAIM_END_DATE) > new Date()) {
							if (!item.havingAnyError) {
								item.havingAnyError = true;
							}
							if (!hasValidationError) {
								hasValidationError = true;
							}
							aValidation.push(this._formatMessageList("Error", "Date", component.getI18n("RestrictingFutureDated"), claimDate));
						}

						//check for max limit for the individate rates

						// handling overlapping check
						// var claimRequestType = component.AppModel.getProperty("/claimRequest/createClaimRequest/claimRequestType");
						for (var c = 0; c < claimItems.length; c++) { //running loop to handle for each date
							var comparingItem = claimItems[c];
							if (claimRequestType === "Daily") {
								if ((item.CLAIM_START_DATE === comparingItem.CLAIM_START_DATE) && (c !== i)) {

									//not more than one per script allowed
									//rate code is 14
									if (item.RATE_TYPE === '10' && comparingItem.RATE_TYPE === '10') {
										// handling start time
										var claimStartDate = new Date(comparingItem.CLAIM_START_DATE);
										var arrStartTime = comparingItem.START_TIME.split(":");
										claimStartDate.setHours(parseInt(arrStartTime[0], 10));
										if (arrStartTime.length === 2) {
											claimStartDate.setMinutes(parseInt(arrStartTime[1], 10));
										} else {
											claimStartDate.setMinutes(0);
										}
										//handling end time
										var claimEndDate = new Date(comparingItem.CLAIM_END_DATE);
										//var arrEndTime = item.END_TIME.split(":");
										var arrEndTime = comparingItem.END_TIME.split(":");
										claimEndDate.setHours(parseInt(arrEndTime[0], 10));
										if (arrEndTime.length === 2) {
											claimEndDate.setMinutes(parseInt(arrEndTime[1], 10));
										} else {
											claimEndDate.setMinutes(0);
										}

										if ((claimStartDate > item.claimStartDate && claimStartDate < item.claimEndDate) || (claimEndDate > item.claimStartDate &&
												claimEndDate < item.claimEndDate)) {
											item.valueStateEndTime = "Error";
											item.valueStateTextEndTime = "Overlapping Issue";
											comparingItem.valueStateEndTime = "Error";
											comparingItem.valueStateTextEndTime = "Overlapping Issue";

											item.valueStateStartTime = "Error";
											//	item.valueStateStartTime = "Overlapping Issue";
											//	comparingItem.valueStateEndTime = "Error";
											comparingItem.valueStateStartTime = "Error";
											comparingItem.valueStateTextStartTime = "Overlapping Issue";
											if (!item.havingAnyError) {
												item.havingAnyError = true;
											}
											if (!hasValidationError) {
												hasValidationError = true;
											}
											aValidation.push(this._formatMessageList("Error", "Claim Dates", component.getI18n("OverlappingIssue"), claimDate));
										}

									}

									//hourly and monthly cannot be possible
									if ((item.RATE_TYPE === '10' && comparingItem.RATE_TYPE === '11') || (comparingItem.RATE_TYPE === '10' && item.RATE_TYPE ===
											'11')) {
										item.valueStateRateType = "Error";
										item.valueStateTextRateType = "Mandatory field";
										if (!item.havingAnyError) {
											item.havingAnyError = true;
										}
										if (!hasValidationError) {
											hasValidationError = true;
										}
										aValidation.push(this._formatMessageList("Error", "Rate Type", component.getI18n("RateTypeHourlyMonthlyMismatch"),
											claimDate));
									}
									//not more than one per script allowed
									//rate code is 14
									if (item.RATE_TYPE === '14' && comparingItem.RATE_TYPE === '14') {
										item.valueStateRateType = "Error";
										item.valueStateTextRateType = "Mandatory field";
										if (!item.havingAnyError) {
											item.havingAnyError = true;
										}
										if (!hasValidationError) {
											hasValidationError = true;
										}
										aValidation.push(this._formatMessageList("Error", "Rate Type", component.getI18n("PerScriptMismatch"), claimDate));
									}
									//not more than one per student allowed
									//rate code is 12
									if (item.RATE_TYPE === '12' && comparingItem.RATE_TYPE === '12') {
										item.valueStateRateType = "Error";
										item.valueStateTextRateType = "Mandatory field";
										if (!item.havingAnyError) {
											item.havingAnyError = true;
										}
										if (!hasValidationError) {
											hasValidationError = true;
										}
										aValidation.push(this._formatMessageList("Error", "Rate Type", component.getI18n("PerStudentMismatch"), claimDate));
									}

								}
							} else {
								if ((c !== i)) {

									//hourly and monthly cannot be possible
									if ((item.RATE_TYPE === '10' && comparingItem.RATE_TYPE === '11') || (comparingItem.RATE_TYPE === '10' && item.RATE_TYPE ===
											'11')) {
										item.valueStateRateType = "Error";
										item.valueStateTextRateType = "Mandatory field";
										if (!item.havingAnyError) {
											item.havingAnyError = true;
										}
										if (!hasValidationError) {
											hasValidationError = true;
										}
										aValidation.push(this._formatMessageList("Error", "Rate Type", component.getI18n("RateTypeHourlyMonthlyMismatch"),
											claimDate));
									}

									if ((item.CLAIM_START_DATE >= comparingItem.CLAIM_START_DATE && item.CLAIM_START_DATE <= comparingItem.CLAIM_END_DATE)) {
										//check same rate type for overlapping
										if (item.RATE_TYPE === comparingItem.RATE_TYPE) {

											item.valueStateStartDate = "Error";
											item.valueStateTextStartDate = "Period Overlapping";
											comparingItem.valueStateStartDate = "Error";
											comparingItem.valueStateTextStartDate = "Period Overlapping";

											item.valueStateEndDate = "Error";
											item.valueStateTextEndDate = "Period Overlapping";
											comparingItem.valueStateEndDate = "Error";
											comparingItem.valueStateTextEndDate = "Period Overlapping";

											if (!item.havingAnyError) {
												item.havingAnyError = true;
											}
											if (!hasValidationError) {
												hasValidationError = true;
											}
											aValidation.push(this._formatMessageList("Error", "Claim Dates", component.getI18n("OverlappingPeriodIssues"), claimDate));
										}
									}
								}
							}

						}
						if (userRole === "CA") {
							if (!item.RATE_TYPE_AMOUNT || parseInt(item.RATE_TYPE_AMOUNT) <= 0) {
								item.valueStateRateAmount = "Error";
								item.valueStateTextRateAmount = "Mandatory field";
								if (!item.havingAnyError) {
									item.havingAnyError = true;
								}
								if (!hasValidationError) {
									hasValidationError = true;
								}
								aValidation.push(this._formatMessageList("Error", "Rate Amount", component.getI18n("RateAmountRequired"), claimDate));
							}
							if (!item.HOURS_UNIT) {
								item.valueStateHoursOrUnit = "Error";
								item.valueStateTextHoursOrUnit = "Mandatory field";
								if (!item.havingAnyError) {
									item.havingAnyError = true;
								}
								if (!hasValidationError) {
									hasValidationError = true;
								}
								aValidation.push(this._formatMessageList("Error", "Hours / Unit", component.getI18n("HoursUnitRequired"), claimDate));
							}
						}
						aResultClaimItems.push(item);
					}

				}
				component.AppModel.setProperty("/claimRequest/createClaimRequest/EclaimsItemDataDetails", aResultClaimItems);
				component.AppModel.setProperty("/claimRequest/createClaimRequest/singleRequestErrorMessages", aValidation);
				return {
					"hasValidationError": hasValidationError
				};
			},

			_fnRejectValidation: function (component) {
				var aValidation = [];
				//	var userRole = component.AppModel.getProperty("/userRole");
				//	var claimItems = component.AppModel.getProperty("/claimRequest/createClaimRequest/EclaimsItemDataDetails");
				//	claimItems = Utility._fnSortingEclaimItemData(claimItems);;
				var hasValidationError = false;
				var remarks = component.AppModel.getProperty("/claimRequest/createClaimRequest/REMARKS");
				if (!remarks.length) {
					if (!hasValidationError) {
						hasValidationError = true;
					}
					aValidation.push(this._formatMessageList("Error", "Remarks", component.getI18n("RemarksMatch"),
						""));
				}
				component.AppModel.setProperty("/claimRequest/createClaimRequest/singleRequestErrorMessages", aValidation);
				return {
					"hasValidationError": hasValidationError
				};
			},

			_fnDefaultAllValueStateAndValueStateText: function (item) {
				//default the value state and value state text for all the columns
				item.valueStateStartDate = "None";
				item.valueStateTextStartDate = "";
				item.valueStateEndDate = "None";
				item.valueStateTextEndDate = "";
				item.valueStateStartTime = "None";
				item.valueStateTextStartTime = "";
				item.valueStateEndTime = "None";
				item.valueStateTextEndTime = "";
				item.valueStateHoursOrUnit = "None";
				item.valueStateTextHoursOrUnit = "";
				item.valueStateRateType = "None";
				item.valueStateTextRateType = "";
				item.valueStateRateAmount = "None";
				item.valueStateTextRateAmount = "";
				item.valueStateDiscAmount = "None";
				item.valueStateTextDiscAmount = "";
				item.valueStateWbs = "None";
				item.valueStateTextWbs = "";
				return item;
			},

			_formatMessageList: function (type, sColumnName, message, claimDate) {
				var messageObj = {};
				messageObj.type = type;

				if (claimDate) {
					messageObj.displayIdx = claimDate;
					messageObj.sTitle = "Claim Date : " + messageObj.displayIdx + "\n Column :" + sColumnName;
					messageObj.idx = claimDate;
				} else {
					messageObj.sTitle = sColumnName;
				}
				messageObj.title = sColumnName;
				messageObj.state = type;
				messageObj.message = message;

				return messageObj;
			}

		});
		return validation;
	},
	true);