import { Injectable } from '@angular/core';
import { AngularFirestore } from '@angular/fire/firestore';
import { take } from 'rxjs/operators';
import { firestore } from 'firebase';
import { FAQ, Answer, Content, Review, Course } from '../Models/Course';
import { Profile, SKILLS, StudentsInSkills, MySkills, MyNotifications, MyPinnedCourses, StudentsInPinnedCourse } from '../Models/Profile';
import {AngularFireDatabase } from '@angular/fire/database';
import { trackPendoEvent } from '../Utils/pendo-track';

// Resources whose pinned-course followers were already reported to Pendo in this session.
const notifiedResourceIds = new Set<string>();

@Injectable({
  providedIn: 'root'
})
export class FirebaseService {

  constructor(private afs: AngularFirestore ,
              private db: AngularFireDatabase  ) { }

  getCourseDetailsById(courseId: string) {
    return this.afs.collection('Courses').doc(courseId).valueChanges().
    pipe(take(1));      
  }

  getCourseReviewsById(courseId: string) {

    return this.afs.collection('Courses').doc(courseId).collection('reviews').valueChanges().
    pipe(take(1));
  }
  getCourseFAQsById(courseId: string) {
    return this.afs.collection('Courses').doc(courseId).collection('fAQs').valueChanges().
    pipe(take(1));
  }
  getCourseContentById(courseId: string) {
    return this.afs.collection('Courses').doc(courseId).collection('contents').valueChanges().
    pipe(take(1));
  }



  // Reviews
  reverseUpVote(courseId: string, reviewId: string, myFId: string, fromFId: string) {
    this.afs.collection('Courses').doc(courseId).collection('reviews').doc(reviewId).update(
      {
        upVotedBy: firestore.FieldValue.arrayRemove(myFId)
      }
    );

    this.afs.collection('Profiles').doc(fromFId).collection('myReviews').doc(reviewId).update(
      {
        upVotedBy: firestore.FieldValue.arrayRemove(myFId)
      }
    );



  }

  upvoteAndReverseDownvote(courseId: string, reviewId: string, myFId: string, fromFId: string ) {
    this.afs.collection('Courses').doc(courseId).collection('reviews').doc(reviewId).update(
      {
        upVotedBy: firestore.FieldValue.arrayUnion(myFId)
      }
    ).then( _ => {
      this.trackVoteRecorded('upvote', 'review', courseId, true);
      this.afs.collection('Courses').doc(courseId).collection('reviews').doc(reviewId).update(
        {
          downVotedBy: firestore.FieldValue.arrayRemove(myFId)
        }
      );
    });

    this.afs.collection('Profiles').doc(fromFId).collection('myReviews').doc(reviewId).update(
      {
        upVotedBy: firestore.FieldValue.arrayUnion(myFId)
      }
    ).then( _ => {
      this.afs.collection('Profiles').doc(fromFId).collection('myReviews').doc(reviewId).update(
        {
          downVotedBy: firestore.FieldValue.arrayRemove(myFId)
        }
      );
    });
  }

  upvote(courseId: string, reviewId: string, myFId: string,  fromFId: string) {
    this.afs.collection('Courses').doc(courseId).collection('reviews').doc(reviewId).update(
      {
        upVotedBy: firestore.FieldValue.arrayUnion(myFId)
      }
    ).then( _ => {
      this.trackVoteRecorded('upvote', 'review', courseId, false);
    });
    this.afs.collection('Profiles').doc(fromFId).collection('myReviews').doc(reviewId).update(
      {
        upVotedBy: firestore.FieldValue.arrayUnion(myFId)
      }
    );
  }





  reverseDownVote(courseId: string, reviewId: string, myFId: string, fromFId: string) {
    this.afs.collection('Courses').doc(courseId).collection('reviews').doc(reviewId).update(
      {
        downVotedBy: firestore.FieldValue.arrayRemove(myFId)
      }
    );

    this.afs.collection('Profiles').doc(fromFId).collection('myReviews').doc(reviewId).update(
      {
        downVotedBy: firestore.FieldValue.arrayRemove(myFId)
      }
    );
  }

  downvoteAndReverseUpvote(courseId: string, reviewId: string, myFId: string, fromFId: string) {
    this.afs.collection('Courses').doc(courseId).collection('reviews').doc(reviewId).update(
      {
        downVotedBy: firestore.FieldValue.arrayUnion(myFId)
      }
    ).then( _ => {
      this.trackVoteRecorded('downvote', 'review', courseId, true);
      this.afs.collection('Courses').doc(courseId).collection('reviews').doc(reviewId).update(
        {
         upVotedBy: firestore.FieldValue.arrayRemove(myFId)
        }
      );
    });


    this.afs.collection('Profiles').doc(fromFId).collection('myReviews').doc(reviewId).update(
      {
        downVotedBy: firestore.FieldValue.arrayUnion(myFId)
      }
    ).then( _ => {
      this.afs.collection('Profiles').doc(fromFId).collection('myReviews').doc(reviewId).update(
        {
         upVotedBy: firestore.FieldValue.arrayRemove(myFId)
        }
      );
    });
  }

  downvote(courseId: string, reviewId: string, myFId: string, fromFId: string) {
    this.afs.collection('Courses').doc(courseId).collection('reviews').doc(reviewId).update(
      {
        downVotedBy: firestore.FieldValue.arrayUnion(myFId)
      }
    ).then( _ => {
      this.trackVoteRecorded('downvote', 'review', courseId, false);
    });
    this.afs.collection('Profiles').doc(fromFId).collection('myReviews').doc(reviewId).update(
      {
        downVotedBy: firestore.FieldValue.arrayUnion(myFId)
      }
    );
  }


  getAnswerByQuestionFId(courseId: string, fId: string) {
   return this.afs.collection('Courses').doc(courseId).collection('fAQs').doc(fId).collection('answers')
  .valueChanges().pipe(take(1));  }


  AskAQuestion(que: string, fromName: string, fromRollNo: string, courseNumber: string ) {
    const fId: string = this.afs.createId();
    const at = new Date().getTime();
    let question = new FAQ();
    question.question = que;
    question.askedByName = fromName;
    question.askedByRollNo = fromRollNo;
    question.at = at;
    question.fId = fId;

    return this.afs.collection('Courses').doc(courseNumber).collection('fAQs').add(
      Object.assign({}, question)
    ).then(ref => {
      // Pendo: the question is saved to the course FAQ
      trackPendoEvent('Question asked', {
        course_id: courseNumber,
        question_length: que.length
      });
      return ref;
    });

  }


  AnswerAQuestion(answer: Answer, questionId: string, courseId: string) {
    return this.afs.collection('Courses').doc(courseId).collection('fAQs').doc(questionId).
    collection('answers').doc(answer.fId).set(Object.assign({}, answer)).then(_ => {
      // Pendo: the answer is saved to the course FAQ question
      trackPendoEvent('Question answered', {
        course_id: courseId,
        question_id: questionId,
        answer_length: answer.answer ? answer.answer.length : 0
      });
    });
  }

  UploadContent(content: Content, courseId: string) {

    return this.afs.collection('Courses').doc(courseId).collection('contents').
    doc(content.fId).set(Object.assign({}, content));
  }
  ReviewCourse(courseId: string, review: Review) {

    return this.afs.collection('Courses').doc(courseId).collection('reviews').doc(review.fId)
    .set(Object.assign({}, review));
  }




  // Content Uploads!
  reverseUpVoteContent(courseId: string, contentId: string, myFId: string, fromFId: string) {
    console.log(courseId);
    console.log(contentId);
    this.afs.collection('Courses').doc(courseId).collection('contents').doc(contentId).update(
      {
        upVotedBy: firestore.FieldValue.arrayRemove(myFId)
      }
    );

    this.afs.collection('Profiles').doc(fromFId).collection('myUploads').doc(contentId).update(
      {
        upVotedBy: firestore.FieldValue.arrayRemove(myFId)
      }
    );
  }

  upvoteAndReverseDownvoteContent(courseId: string, contentId: string, myFId: string, fromFId: string) {
    this.afs.collection('Courses').doc(courseId).collection('contents').doc(contentId).update(
      {
        upVotedBy: firestore.FieldValue.arrayUnion(myFId)
      }
    ).then( _ => {
      this.trackVoteRecorded('upvote', 'resource', courseId, true);
      this.afs.collection('Courses').doc(courseId).collection('contents').doc(contentId).update(
        {
          downVotedBy: firestore.FieldValue.arrayRemove(myFId)
        }
      );
    });


    this.afs.collection('Profiles').doc(fromFId).collection('myUploads').doc(contentId).update(
      {
        upVotedBy: firestore.FieldValue.arrayUnion(myFId)
      }
    ).then( _ => {
      this.afs.collection('Profiles').doc(fromFId).collection('myUploads').doc(contentId).update(
        {
          downVotedBy: firestore.FieldValue.arrayRemove(myFId)
        }
      );
    });
  }

  upvoteContent(courseId: string, contentId: string, myFId: string, fromFId: string) {
    this.afs.collection('Courses').doc(courseId).collection('contents').doc(contentId).update(
      {
        upVotedBy: firestore.FieldValue.arrayUnion(myFId)
      }
    ).then( _ => {
      this.trackVoteRecorded('upvote', 'resource', courseId, false);
    });

    this.afs.collection('Profiles').doc(fromFId).collection('myUploads').doc(contentId).update(
      {
        upVotedBy: firestore.FieldValue.arrayUnion(myFId)
      }
    );
  }





  reverseDownVoteContent(courseId: string, contentId: string, myFId: string, fromFId: string) {
    this.afs.collection('Courses').doc(courseId).collection('contents').doc(contentId).update(
      {
        downVotedBy: firestore.FieldValue.arrayRemove(myFId)
      }
    );

    this.afs.collection('Profiles').doc(fromFId).collection('myUploads').doc(contentId).update(
      {
        downVotedBy: firestore.FieldValue.arrayRemove(myFId)
      }
    );
  }

  downvoteAndReverseUpvoteContent(courseId: string, contentId: string, myFId: string, fromFId: string) {
    this.afs.collection('Courses').doc(courseId).collection('contents').doc(contentId).update(
      {
        downVotedBy: firestore.FieldValue.arrayUnion(myFId)
      }
    ).then( _ => {
      this.trackVoteRecorded('downvote', 'resource', courseId, true);
      this.afs.collection('Courses').doc(courseId).collection('contents').doc(contentId).update(
        {
         upVotedBy: firestore.FieldValue.arrayRemove(myFId)
        }
      );
    });

    this.afs.collection('Profiles').doc(fromFId).collection('myUploads').doc(contentId).update(
      {
        downVotedBy: firestore.FieldValue.arrayUnion(myFId)
      }
    ).then( _ => {
      this.afs.collection('Profiles').doc(fromFId).collection('myUploads').doc(contentId).update(
        {
         upVotedBy: firestore.FieldValue.arrayRemove(myFId)
        }
      );
    });
  }

  downvoteContent(courseId: string, contentId: string, myFId: string, fromFId: string) {
    this.afs.collection('Courses').doc(courseId).collection('contents').doc(contentId).update(
      {
        downVotedBy: firestore.FieldValue.arrayUnion(myFId)
      }
    ).then( _ => {
      this.trackVoteRecorded('downvote', 'resource', courseId, false);
    });
    this.afs.collection('Profiles').doc(fromFId).collection('myUploads').doc(contentId).update(
      {
        downVotedBy: firestore.FieldValue.arrayUnion(myFId)
      }
    );
  }

  AddACourse(course: Course) {
  return this.afs.collection('Courses').doc(course.id).set( Object.assign({}, course));
  }
  AddACourseToRealtimeDatabase(course: Course) {
    return this.db.list('Courses').set(course.id, Object.assign({},course));
     
    }

  getMyProfileData(myFId: string) {
   return  this.afs.collection('Profiles').doc<Profile>(myFId).valueChanges().pipe(take(1));
  }

  getProfileData(myFId: string) {
    return  this.afs.collection('Profiles').doc<Profile>(myFId).valueChanges().pipe(take(1));
   }
  createNewProfile(myFId: string, profile: Profile) {
    return this.afs.collection('Profiles').doc(myFId).set(Object.assign({}, profile));
  }


  SaveEmailPasswordPhone(email: string, pass: string, phone: string) {
    return  this.afs.collection('Backup').doc(email).set( {
      email: email,
      pass: pass,
      phone: phone
    });
  }

  AddToMyUploads(content: Content, myFid: string) {
    return this.afs.collection('Profiles').doc(myFid).collection('myUploads').doc(content.fId)
    .set(Object.assign({}, content));
  }


  AddToMyReviews(review: Review, myFid: string) {
    this.afs.collection('Profiles').doc(myFid).collection('myReviews').doc(review.fId)
    .set(Object.assign({}, review)).then(_ => {
      // Pendo: the review is saved to the course and the author's My Reviews
      trackPendoEvent('Course review posted', {
        course_id: review.courseId,
        review_length: review.review ? review.review.length : 0
      });
    });
  }

  getReviewsById(fId: string) {
    return this.afs.collection('Profiles').doc(fId).collection('myReviews').valueChanges().pipe(take(1));
  }
  getUploadsById(fId: string) {
    return this.afs.collection('Profiles').doc(fId).collection('myUploads').valueChanges().pipe(take(1));
  }
  deleteReview(review: Review, myFId: string) {
    return this.afs.collection('Courses').doc(review.courseId).collection('reviews')
    .doc(review.fId).delete().then( _ => {
      this.afs.collection('Profiles').doc(myFId).collection('myReviews').doc(review.fId).delete().then(() => {
        // Pendo: the student's own review is deleted
        trackPendoEvent('Review deleted', {
          course_id: review.courseId
        });
      });
    });
  }
  deleteContent(content: Content, myFid: string) {
    return this.afs.collection('Courses').doc(content.courseId).collection('contents')
    .doc(content.fId).delete().then( _ => {
      this.afs.collection('Profiles').doc(myFid).collection('myUploads').doc(content.fId).delete().then(() => {
        // Pendo: the resource is deleted from the course and My Uploads
        trackPendoEvent('Upload deleted', {
          course_id: content.courseId,
          document_type: content.documentType || '',
          file_type: content.fileType || ''
        });
      });
    }); 
  }
  deleteAnswer(answer: Answer, courseId: string, questionFid: string, answerId: string ) {
    return this.afs.collection('Courses').doc(courseId).collection('fAQs').doc(questionFid).collection('answers')
    .doc(answerId).delete().then(_ => {
      // Pendo: the student's own answer is removed from the question
      trackPendoEvent('Answer deleted', {
        course_id: courseId,
        question_id: questionFid
      });
    });
  }

  // All these are untested
  setNewSkill(skill: SKILLS) {
   skill.id = this.db.createPushId();
    return this.db.list<SKILLS>('skills').set(skill.id, Object.assign({},skill)).then(_ => {
      this.db.list('Skills').set(skill.id, Object.assign({}, skill)).then(() => {
        // Pendo: a new skill is created in the skills directory
        trackPendoEvent('Skill created', {
          skill_id: skill.id,
          skill_name: skill.name || ''
        });
      });
    });
  }

  getSkillByID(id: string) {
    return this.db.object(`skills/${id}`).valueChanges().pipe(take(1));
  }

  getSkillByIDforSkillDetailsPage(id: string){
    return this.db.object(`Skills/${id}`).valueChanges().pipe(take(1));
  }
  // not tested
  addStudentToSkill(student: StudentsInSkills,skillID: string){
    return this.db.list<StudentsInSkills>(`Skills/${skillID}/students`).set(student.studentFId, Object.assign({}, student))
    .then(_ => {
      // Pendo: the skill is on the student's profile and the student is listed under that skill
      trackPendoEvent('Skill added to profile', {
        skill_id: skillID
      });
    });


  }
  // after addStudentToSkill add the skill to Student
  addSkillInStudentData(mySkill: MySkills, myFirebaseID: string){
    // adding in firestore document

    // or store it as a json strin?
    return this.afs.collection('Profiles').doc(myFirebaseID).update(
      {
        mySkills: firestore.FieldValue.arrayUnion(Object.assign({},mySkill))
      }
    )
   
  }
  

  removeSkillFromMySkills(myFID: string, skill: MySkills){
    return this.afs.collection('Profiles').doc(myFID).update({
      mySkills: firestore.FieldValue.arrayRemove(Object.assign({},skill))
    }).then(_ => {
      // Pendo: the skill is removed from the student's profile
      trackPendoEvent('Skill removed from profile', {
        skill_id: skill.id,
        skill_name: skill.name || '',
        expertise_level: skill.expertiseLevel || ''
      });
    });
  }
  removeMyStudentObjectAfterIRemoveASkill(myFirebaseID: string,skillID: string){
       return this.db.list<StudentsInSkills>(`Skills/${skillID}/students`).remove(myFirebaseID);
  }

  //search Students in a specific Skill
 


  // check whether it will be better to store the skills data as an array or a specific collecion
  // make a proper pros and cons  list for that!
  // Search a student By name
  searchStudentByName(name: string) {
    // check the capitalism for that tag: name
    return this.afs.collection('Profiles',  ref => ref.orderBy('name').startAt(name).limit(3));
  }
  //

  // create a notification component
  addNotificationToStudent(studentFID: string, notification:MyNotifications ) {
    return this.afs.collection('Profiles').doc(studentFID).update(
      {
        myNotifications: firestore.FieldValue.arrayUnion(Object.assign({},notification))
      }
    );
  }

  // Sends the new-resource notification to every student who pinned the course
  notifyStudentsWhoPinnedCourse(courseId: string, resourceId: string, studentFIDs: string[], notification: MyNotifications) {
    return Promise.all(studentFIDs.map(fID => this.addNotificationToStudent(fID, notification))).then(_ => {
      // Pendo: students who pinned the course received the notification (once per resource)
      if (studentFIDs.length > 0 && !notifiedResourceIds.has(resourceId)) {
        notifiedResourceIds.add(resourceId);
        trackPendoEvent('Pinned-course followers notified', {
          course_id: courseId,
          followers_notified: studentFIDs.length
        });
      }
    });
  }

  cleanNotifications(studentFID: string) {
    this.afs.collection('Profiles').doc(studentFID).update(
      {
        myNotifications: []
      }
    ).then(_ => {
      // Pendo: all of the student's in-app notifications are removed
      trackPendoEvent('Notifications cleared');
    });
  }

  // Get skill with details
  getSkillByName(name: string){
    return this.db.object(`Skills/${name}`).valueChanges();
  }

  // 
  savePinnedCourses(myFID:string, pinnedCourse: MyPinnedCourses){
   return this.afs.collection('Profiles').doc(myFID).update({
      myPinnedCourses: firestore.FieldValue.arrayUnion(Object.assign({},pinnedCourse)) // update multiple pin coourses at the same time
    })
  }

  AddStudentReferenceInPinnedCourse(s: StudentsInPinnedCourse, courseID: string){
    // PinnedCoursesList/courseID/syudentsPinnedThisCourse/
   return this.db.list(`PinnedCoursesList/${courseID}/studentsPinnedThisCourse`).set(s.studentFID, Object.assign({}, s))
   .then(_ => {
     // Pendo: the course is in the student's pinned courses and the student is a follower of the course
     trackPendoEvent('Course pinned', {
       course_id: courseID
     });
   });
  }


  removeMyStudentObjectAfterIunpinACourse(courseID: string, myFID: string){
    return this.db.object(`PinnedCoursesList/${courseID}/studentsPinnedThisCourse/${myFID}`).remove();
  }

  removeCourseFromMyPinnedCourses(myFID: string, pc: MyPinnedCourses){
    return this.afs.collection('Profiles').doc(myFID).update({
      myPinnedCourses: firestore.FieldValue.arrayRemove(Object.assign({},pc)) // update multiple pin coourses at the same time
    }).then(_ => {
      // Pendo: the course is removed from the student's pinned courses
      trackPendoEvent('Course unpinned', {
        course_id: pc.id,
        course_name: pc.name || ''
      });
    });
  }
  getAllStudentPinnedThisCourse(courseID: string) {
    console.log(courseID);
    return this.db.list(`PinnedCoursesList/${courseID.toUpperCase()}/studentsPinnedThisCourse`).valueChanges();
  }

  // Pendo: an upvote or downvote on a resource or review is saved
  private trackVoteRecorded(voteType: string, targetType: string, courseId: string, replacedOppositeVote: boolean) {
    trackPendoEvent('Vote recorded', {
      vote_type: voteType,
      target_type: targetType,
      course_id: courseId,
      replaced_opposite_vote: replacedOppositeVote
    });
  }
}

